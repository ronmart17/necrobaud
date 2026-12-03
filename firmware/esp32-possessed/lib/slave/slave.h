// Modbus RTU slave logic. Plain C++, no Arduino dependency, no dynamic allocation.
// Read only: functions 03 and 04. Every other function code gets exception 01.
//
// Usage from the Arduino glue:
//   slave.feed(byte, micros());            // for every received byte
//   if (slave.frameReady(micros())) {      // poll each loop
//     uint8_t out[Slave::kMaxFrame];
//     size_t n = slave.respond(out);       // 0 means: stay silent
//     if (n > 0) Serial.write(out, n);
//   }
//   slave.tick(500);                       // every 500 ms
#ifndef NECROBAUD_SLAVE_H
#define NECROBAUD_SLAVE_H

#include <stddef.h>
#include <stdint.h>

#include "registers.h"

class Slave {
 public:
  static constexpr size_t kMaxFrame = 256;   // Modbus RTU ADU limit
  static constexpr size_t kMaxInput = 64;    // input registers with live state
  static constexpr size_t kMaxCounters = 8;  // 32-bit counters

  // The tables are not copied and must outlive the Slave. Counts above kMaxInput or
  // kMaxCounters are clamped. `baud` sets the 3.5 character silent interval.
  Slave(uint8_t address, uint32_t baud, const RegisterEntry* holding, size_t holdingCount,
        const RegisterEntry* input, size_t inputCount, const CounterEntry* counters,
        size_t counterCount);

  // Silent interval in microseconds for `baud`: 3.5 characters of 11 bits, or 1750 us above
  // 19200 baud.
  static uint32_t silentIntervalMicros(uint32_t baud);

  // Adds one received byte. If the silent interval has passed since the previous byte and an
  // earlier frame was never answered, that earlier frame is discarded.
  void feed(uint8_t byte, uint32_t nowMicros);

  // True once the silent interval has passed after the last byte of a non-empty frame.
  bool frameReady(uint32_t nowMicros);

  // Handles the completed frame and writes the response to `out` (at least kMaxFrame bytes).
  // Returns the response length, or 0 when no response is due (bad CRC, short frame, other
  // address, overflow, or no frame ready). Always consumes the frame.
  size_t respond(uint8_t* out);

  // Advances the live values by `elapsedMs`: drift registers get a fresh value around their
  // base and counters grow by perSecond * elapsedMs / 1000 (remainders are kept).
  void tick(uint32_t elapsedMs);

  // Seeds the drift generator (it is deterministic for a given seed).
  void seed(uint32_t value);

  // Current value of an input register, or false when the address is not mapped.
  bool readInput(uint16_t address, uint16_t* value) const;
  // Current value of a holding register, or false when the address is not mapped.
  bool readHolding(uint16_t address, uint16_t* value) const;

 private:
  uint32_t nextRandom();
  size_t exception(uint8_t function, uint8_t code, uint8_t* out) const;

  uint8_t address_;
  uint32_t silentMicros_;
  const RegisterEntry* holding_;
  size_t holdingCount_;
  const RegisterEntry* input_;
  size_t inputCount_;
  const CounterEntry* counters_;
  size_t counterCount_;

  uint16_t driftValues_[kMaxInput];
  uint32_t counterValues_[kMaxCounters];
  uint32_t counterRemainder_[kMaxCounters];  // in thousandths of a count
  uint32_t rng_;

  uint8_t buffer_[kMaxFrame];
  size_t length_;
  uint32_t lastByteMicros_;
  bool overflow_;
  bool ready_;
};

#endif // NECROBAUD_SLAVE_H
