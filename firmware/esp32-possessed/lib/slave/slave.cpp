#include "slave.h"

#include "crc16.h"

namespace {

constexpr uint8_t kFnReadHolding = 0x03;
constexpr uint8_t kFnReadInput = 0x04;

constexpr uint8_t kExIllegalFunction = 0x01;
constexpr uint8_t kExIllegalAddress = 0x02;
constexpr uint8_t kExIllegalValue = 0x03;

constexpr size_t kMinFrame = 4;       // address, function, CRC
constexpr size_t kReadRequestLen = 8; // address, function, start(2), quantity(2), CRC(2)
constexpr uint16_t kMaxQuantity = 125;

size_t appendCrc(uint8_t* out, size_t length) {
  const uint16_t crc = crc16(out, length);
  out[length] = static_cast<uint8_t>(crc & 0xFF);  // low byte first
  out[length + 1] = static_cast<uint8_t>(crc >> 8);
  return length + 2;
}

}  // namespace

Slave::Slave(uint8_t address, uint32_t baud, const RegisterEntry* holding, size_t holdingCount,
             const RegisterEntry* input, size_t inputCount, const CounterEntry* counters,
             size_t counterCount)
    : address_(address),
      silentMicros_(silentIntervalMicros(baud)),
      holding_(holding),
      holdingCount_(holding == nullptr ? 0 : holdingCount),
      input_(input),
      inputCount_(input == nullptr ? 0 : (inputCount > kMaxInput ? kMaxInput : inputCount)),
      counters_(counters),
      counterCount_(counters == nullptr ? 0
                                        : (counterCount > kMaxCounters ? kMaxCounters : counterCount)),
      driftValues_{},
      counterValues_{},
      counterRemainder_{},
      rng_(0x2545F491u),
      buffer_{},
      length_(0),
      lastByteMicros_(0),
      overflow_(false),
      ready_(false) {
  for (size_t i = 0; i < inputCount_; ++i) {
    driftValues_[i] = input_[i].base;
  }
  for (size_t i = 0; i < counterCount_; ++i) {
    counterValues_[i] = counters_[i].base;
  }
}

uint32_t Slave::silentIntervalMicros(uint32_t baud) {
  if (baud == 0 || baud > 19200) {
    return 1750;
  }
  // 3.5 characters * 11 bits (start, 8 data, parity or stop, stop), in microseconds, rounded up.
  const uint64_t micros = (static_cast<uint64_t>(35) * 11 * 100000 + baud - 1) / baud;
  return static_cast<uint32_t>(micros);
}

void Slave::feed(uint8_t byte, uint32_t nowMicros) {
  if (length_ > 0 && static_cast<uint32_t>(nowMicros - lastByteMicros_) >= silentMicros_) {
    // The previous frame ended and was never answered: drop it and start a new one.
    length_ = 0;
    overflow_ = false;
    ready_ = false;
  }
  if (ready_) {
    // A completed frame is still waiting for respond(); this byte begins the next frame.
    length_ = 0;
    overflow_ = false;
    ready_ = false;
  }
  if (length_ < kMaxFrame) {
    buffer_[length_++] = byte;
  } else {
    overflow_ = true;
  }
  lastByteMicros_ = nowMicros;
}

bool Slave::frameReady(uint32_t nowMicros) {
  if (ready_) {
    return true;
  }
  if (length_ > 0 && static_cast<uint32_t>(nowMicros - lastByteMicros_) >= silentMicros_) {
    ready_ = true;
  }
  return ready_;
}

size_t Slave::exception(uint8_t function, uint8_t code, uint8_t* out) const {
  out[0] = address_;
  out[1] = static_cast<uint8_t>(function | 0x80);
  out[2] = code;
  return appendCrc(out, 3);
}

size_t Slave::respond(uint8_t* out) {
  if (!ready_ || out == nullptr) {
    return 0;
  }
  const size_t length = length_;
  const bool overflow = overflow_;
  length_ = 0;
  overflow_ = false;
  ready_ = false;

  if (overflow || length < kMinFrame) {
    return 0;
  }
  const uint16_t received =
      static_cast<uint16_t>(buffer_[length - 2] | (static_cast<uint16_t>(buffer_[length - 1]) << 8));
  if (crc16(buffer_, length - 2) != received) {
    return 0;
  }
  if (buffer_[0] != address_) {
    return 0;
  }

  const uint8_t function = buffer_[1];
  if (function != kFnReadHolding && function != kFnReadInput) {
    // Includes every write function (05, 06, 15, 16, 22, 23). Nothing is ever stored.
    return exception(function, kExIllegalFunction, out);
  }
  if (length != kReadRequestLen) {
    return exception(function, kExIllegalValue, out);
  }

  const uint16_t start = static_cast<uint16_t>((buffer_[2] << 8) | buffer_[3]);
  const uint16_t quantity = static_cast<uint16_t>((buffer_[4] << 8) | buffer_[5]);
  if (quantity < 1 || quantity > kMaxQuantity) {
    return exception(function, kExIllegalValue, out);
  }

  const bool isInput = function == kFnReadInput;
  for (uint32_t i = 0; i < quantity; ++i) {
    const uint32_t address = static_cast<uint32_t>(start) + i;
    uint16_t unused = 0;
    const bool mapped = address <= 0xFFFF && (isInput ? readInput(static_cast<uint16_t>(address), &unused)
                                                      : readHolding(static_cast<uint16_t>(address), &unused));
    if (!mapped) {
      return exception(function, kExIllegalAddress, out);
    }
  }

  out[0] = address_;
  out[1] = function;
  out[2] = static_cast<uint8_t>(quantity * 2);
  size_t pos = 3;
  for (uint16_t i = 0; i < quantity; ++i) {
    uint16_t value = 0;
    const uint16_t address = static_cast<uint16_t>(start + i);
    if (isInput) {
      readInput(address, &value);
    } else {
      readHolding(address, &value);
    }
    out[pos++] = static_cast<uint8_t>(value >> 8);
    out[pos++] = static_cast<uint8_t>(value & 0xFF);
  }
  return appendCrc(out, pos);
}

bool Slave::readHolding(uint16_t address, uint16_t* value) const {
  const int index = findRegister(holding_, holdingCount_, address);
  if (index < 0) {
    return false;
  }
  if (value != nullptr) {
    *value = holding_[index].base;  // holding registers never change
  }
  return true;
}

bool Slave::readInput(uint16_t address, uint16_t* value) const {
  const int index = findRegister(input_, inputCount_, address);
  if (index < 0) {
    return false;
  }
  const RegisterEntry& entry = input_[index];
  uint16_t result = entry.base;
  switch (entry.kind) {
    case REG_DRIFT:
      result = driftValues_[index];
      break;
    case REG_COUNTER_HI: {
      const int counter = findCounter(counters_, counterCount_, address);
      if (counter >= 0) {
        result = static_cast<uint16_t>(counterValues_[counter] >> 16);
      }
      break;
    }
    case REG_COUNTER_LO: {
      const int counter = address == 0 ? -1 : findCounter(counters_, counterCount_, static_cast<uint16_t>(address - 1));
      if (counter >= 0) {
        result = static_cast<uint16_t>(counterValues_[counter] & 0xFFFF);
      }
      break;
    }
    case REG_CONSTANT:
    default:
      break;
  }
  if (value != nullptr) {
    *value = result;
  }
  return true;
}

void Slave::seed(uint32_t value) {
  rng_ = value == 0 ? 0x2545F491u : value;  // xorshift32 must not start at zero
}

uint32_t Slave::nextRandom() {
  rng_ ^= rng_ << 13;
  rng_ ^= rng_ >> 17;
  rng_ ^= rng_ << 5;
  return rng_;
}

void Slave::tick(uint32_t elapsedMs) {
  for (size_t i = 0; i < inputCount_; ++i) {
    const RegisterEntry& entry = input_[i];
    if (entry.kind != REG_DRIFT) {
      continue;
    }
    const int32_t span = 2 * static_cast<int32_t>(entry.drift) + 1;
    const int32_t offset = static_cast<int32_t>(nextRandom() % static_cast<uint32_t>(span)) - entry.drift;
    int32_t next = static_cast<int32_t>(entry.base) + offset;
    if (next < 0) {
      next = 0;
    } else if (next > 0xFFFF) {
      next = 0xFFFF;
    }
    driftValues_[i] = static_cast<uint16_t>(next);
  }

  for (size_t i = 0; i < counterCount_; ++i) {
    const uint64_t total = static_cast<uint64_t>(counterRemainder_[i]) +
                           static_cast<uint64_t>(counters_[i].perSecond) * elapsedMs;
    const uint64_t grown = static_cast<uint64_t>(counterValues_[i]) + total / 1000;
    counterValues_[i] = grown > 0xFFFFFFFFull ? 0xFFFFFFFFu : static_cast<uint32_t>(grown);
    counterRemainder_[i] = static_cast<uint32_t>(total % 1000);
  }
}
