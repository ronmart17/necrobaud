// Native Unity tests for lib/slave (Requirement 6.2 and 6.3).
// crc16 is used only to frame requests and to check response framing. The CRC example from
// Requirement 6.3 is checked against hard-coded bytes.
#include <stddef.h>
#include <stdint.h>
#include <string.h>

#include <unity.h>

#include "crc16.h"
#include "slave.h"

namespace {

constexpr uint8_t kAddress = 17;
constexpr uint32_t kBaud = 9600;
constexpr uint32_t kSilent9600 = 4011;  // 3.5 chars * 11 bits at 9600 baud, rounded up, in us
constexpr uint32_t kByteGap = 100;      // spacing between bytes inside a frame, in us

// Holding: 0, 1, 2 and 10 are mapped. Addresses 3 to 9 are not.
const RegisterEntry kHolding[] = {
    {0, 1, 0, REG_CONSTANT},
    {1, 300, 0, REG_CONSTANT},
    {2, 4, 0, REG_CONSTANT},
    {10, 0xBEEF, 0, REG_CONSTANT},
};

// Input: 0, 1, 2, 10 (counter high), 11 (counter low). Address 3 is not mapped.
const RegisterEntry kInput[] = {
    {0, 2301, 15, REG_DRIFT},
    {1, 5000, 3, REG_DRIFT},
    {2, 8, 0, REG_CONSTANT},
    {10, 0, 0, REG_COUNTER_HI},
    {11, 0, 0, REG_COUNTER_LO},
};

// Starts close to a 16-bit word boundary so ticks cross it.
const CounterEntry kCounters[] = {{10, 0x0001FFF0u, 100}};

constexpr size_t kHoldingCount = sizeof(kHolding) / sizeof(kHolding[0]);
constexpr size_t kInputCount = sizeof(kInput) / sizeof(kInput[0]);
constexpr size_t kCounterCount = sizeof(kCounters) / sizeof(kCounters[0]);

Slave* slave = nullptr;

Slave* makeSlave(uint32_t baud) {
  return new Slave(kAddress, baud, kHolding, kHoldingCount, kInput, kInputCount, kCounters,
                   kCounterCount);
}

// Appends the CRC (low byte first) to `body` and returns the full frame length.
size_t withCrc(uint8_t* frame, size_t bodyLength) {
  const uint16_t crc = crc16(frame, bodyLength);
  frame[bodyLength] = static_cast<uint8_t>(crc & 0xFF);
  frame[bodyLength + 1] = static_cast<uint8_t>(crc >> 8);
  return bodyLength + 2;
}

size_t buildRead(uint8_t* frame, uint8_t address, uint8_t function, uint16_t start,
                 uint16_t quantity) {
  frame[0] = address;
  frame[1] = function;
  frame[2] = static_cast<uint8_t>(start >> 8);
  frame[3] = static_cast<uint8_t>(start & 0xFF);
  frame[4] = static_cast<uint8_t>(quantity >> 8);
  frame[5] = static_cast<uint8_t>(quantity & 0xFF);
  return withCrc(frame, 6);
}

// Feeds a frame byte by byte starting at `start`. Returns the time of the last byte.
uint32_t feedFrame(Slave& s, const uint8_t* frame, size_t length, uint32_t start) {
  uint32_t now = start;
  for (size_t i = 0; i < length; ++i) {
    s.feed(frame[i], now);
    if (i + 1 < length) {
      now += kByteGap;
    }
  }
  return now;
}

// Sends a frame, waits for the silent interval and returns the response length (0 = silent).
size_t exchange(Slave& s, const uint8_t* frame, size_t length, uint8_t* out,
                uint32_t silent = kSilent9600) {
  const uint32_t last = feedFrame(s, frame, length, 1000);
  TEST_ASSERT_TRUE_MESSAGE(s.frameReady(last + silent), "frame should be complete after silence");
  return s.respond(out);
}

void assertValidCrc(const uint8_t* response, size_t length) {
  TEST_ASSERT_TRUE(length >= 4);
  const uint16_t crc = crc16(response, length - 2);
  TEST_ASSERT_EQUAL_UINT8(static_cast<uint8_t>(crc & 0xFF), response[length - 2]);
  TEST_ASSERT_EQUAL_UINT8(static_cast<uint8_t>(crc >> 8), response[length - 1]);
}

void assertException(const uint8_t* response, size_t length, uint8_t function, uint8_t code) {
  TEST_ASSERT_EQUAL_UINT32(5, length);
  TEST_ASSERT_EQUAL_UINT8(kAddress, response[0]);
  TEST_ASSERT_EQUAL_UINT8(static_cast<uint8_t>(function | 0x80), response[1]);
  TEST_ASSERT_EQUAL_UINT8(code, response[2]);
  assertValidCrc(response, length);
}

// Snapshot of every readable register, to prove that a request changes nothing.
struct Snapshot {
  uint16_t holding[16];
  bool holdingMapped[16];
  uint16_t input[16];
  bool inputMapped[16];
};

Snapshot snapshot(const Slave& s) {
  Snapshot snap;
  memset(&snap, 0, sizeof(snap));
  for (uint16_t a = 0; a < 16; ++a) {
    snap.holdingMapped[a] = s.readHolding(a, &snap.holding[a]);
    snap.inputMapped[a] = s.readInput(a, &snap.input[a]);
  }
  return snap;
}

void assertSameSnapshot(const Snapshot& before, const Snapshot& after) {
  for (size_t a = 0; a < 16; ++a) {
    TEST_ASSERT_EQUAL(before.holdingMapped[a], after.holdingMapped[a]);
    TEST_ASSERT_EQUAL_UINT16(before.holding[a], after.holding[a]);
    TEST_ASSERT_EQUAL(before.inputMapped[a], after.inputMapped[a]);
    TEST_ASSERT_EQUAL_UINT16(before.input[a], after.input[a]);
  }
}

uint32_t counterValue(const Slave& s) {
  uint16_t hi = 0;
  uint16_t lo = 0;
  TEST_ASSERT_TRUE(s.readInput(10, &hi));
  TEST_ASSERT_TRUE(s.readInput(11, &lo));
  return (static_cast<uint32_t>(hi) << 16) | lo;
}

}  // namespace

void setUp() { slave = makeSlave(kBaud); }

void tearDown() {
  delete slave;
  slave = nullptr;
}

// ---- Requirement 6.3: CRC example ------------------------------------------------------

void test_crc16_example_from_requirement() {
  const uint8_t request[] = {0x01, 0x03, 0x00, 0x00, 0x00, 0x0A};
  const uint16_t crc = crc16(request, sizeof(request));
  // Expected bytes on the wire are C5 CD (low byte first), hard-coded from the requirement.
  TEST_ASSERT_EQUAL_HEX8(0xC5, crc & 0xFF);
  TEST_ASSERT_EQUAL_HEX8(0xCD, crc >> 8);
  TEST_ASSERT_EQUAL_HEX16(0xCDC5, crc);
}

void test_crc16_empty_input_is_initial_value() {
  TEST_ASSERT_EQUAL_HEX16(0xFFFF, crc16(nullptr, 0));
}

// ---- Valid reads -----------------------------------------------------------------------

void test_valid_03_request_returns_holding_values() {
  uint8_t request[8];
  uint8_t out[Slave::kMaxFrame];
  const size_t n = exchange(*slave, request, buildRead(request, kAddress, 0x03, 0, 3), out);
  const uint8_t expected[] = {kAddress, 0x03, 0x06, 0x00, 0x01, 0x01, 0x2C, 0x00, 0x04};
  TEST_ASSERT_EQUAL_UINT32(sizeof(expected) + 2, n);
  TEST_ASSERT_EQUAL_UINT8_ARRAY(expected, out, sizeof(expected));
  assertValidCrc(out, n);
}

void test_valid_03_request_single_sparse_register() {
  uint8_t request[8];
  uint8_t out[Slave::kMaxFrame];
  const size_t n = exchange(*slave, request, buildRead(request, kAddress, 0x03, 10, 1), out);
  const uint8_t expected[] = {kAddress, 0x03, 0x02, 0xBE, 0xEF};
  TEST_ASSERT_EQUAL_UINT32(sizeof(expected) + 2, n);
  TEST_ASSERT_EQUAL_UINT8_ARRAY(expected, out, sizeof(expected));
  assertValidCrc(out, n);
}

void test_valid_04_request_returns_input_values() {
  uint8_t request[8];
  uint8_t out[Slave::kMaxFrame];
  const size_t n = exchange(*slave, request, buildRead(request, kAddress, 0x04, 2, 1), out);
  const uint8_t expected[] = {kAddress, 0x04, 0x02, 0x00, 0x08};
  TEST_ASSERT_EQUAL_UINT32(sizeof(expected) + 2, n);
  TEST_ASSERT_EQUAL_UINT8_ARRAY(expected, out, sizeof(expected));
  assertValidCrc(out, n);
}

void test_valid_04_request_matches_readInput_for_live_registers() {
  uint8_t request[8];
  uint8_t out[Slave::kMaxFrame];
  slave->seed(7);
  slave->tick(500);
  const size_t n = exchange(*slave, request, buildRead(request, kAddress, 0x04, 0, 3), out);
  TEST_ASSERT_EQUAL_UINT32(3 + 6 + 2, n);
  TEST_ASSERT_EQUAL_UINT8(0x06, out[2]);
  for (uint16_t i = 0; i < 3; ++i) {
    uint16_t value = 0;
    TEST_ASSERT_TRUE(slave->readInput(i, &value));
    TEST_ASSERT_EQUAL_UINT8(static_cast<uint8_t>(value >> 8), out[3 + 2 * i]);
    TEST_ASSERT_EQUAL_UINT8(static_cast<uint8_t>(value & 0xFF), out[4 + 2 * i]);
  }
  assertValidCrc(out, n);
}

void test_slave_answers_two_requests_in_a_row() {
  uint8_t request[8];
  uint8_t out[Slave::kMaxFrame];
  TEST_ASSERT_EQUAL_UINT32(7, exchange(*slave, request, buildRead(request, kAddress, 0x03, 0, 1), out));
  const size_t length = buildRead(request, kAddress, 0x04, 2, 1);
  const uint32_t last = feedFrame(*slave, request, length, 100000);
  TEST_ASSERT_TRUE(slave->frameReady(last + kSilent9600));
  TEST_ASSERT_EQUAL_UINT32(7, slave->respond(out));
  TEST_ASSERT_EQUAL_UINT8(0x04, out[1]);
}

// ---- Silence ---------------------------------------------------------------------------

void test_wrong_address_gets_no_answer() {
  uint8_t request[8];
  uint8_t out[Slave::kMaxFrame];
  const uint8_t others[] = {0, 1, 16, 18, 247, 255};
  for (size_t i = 0; i < sizeof(others); ++i) {
    Slave other(kAddress, kBaud, kHolding, kHoldingCount, kInput, kInputCount, kCounters,
                kCounterCount);
    TEST_ASSERT_EQUAL_UINT32(0, exchange(other, request, buildRead(request, others[i], 0x03, 0, 1), out));
  }
}

void test_wrong_address_with_write_function_gets_no_answer() {
  uint8_t frame[8] = {0x01, 0x06, 0x00, 0x00, 0x00, 0x01};
  uint8_t out[Slave::kMaxFrame];
  TEST_ASSERT_EQUAL_UINT32(0, exchange(*slave, frame, withCrc(frame, 6), out));
}

void test_bad_crc_gets_no_answer() {
  uint8_t request[8];
  uint8_t out[Slave::kMaxFrame];
  const size_t length = buildRead(request, kAddress, 0x03, 0, 1);
  request[length - 1] ^= 0xFF;
  TEST_ASSERT_EQUAL_UINT32(0, exchange(*slave, request, length, out));
}

void test_any_single_flipped_bit_gets_no_answer() {
  uint8_t good[8];
  uint8_t out[Slave::kMaxFrame];
  const size_t length = buildRead(good, kAddress, 0x03, 0, 1);
  for (size_t bit = 0; bit < length * 8; ++bit) {
    uint8_t frame[8];
    memcpy(frame, good, length);
    frame[bit / 8] ^= static_cast<uint8_t>(1u << (bit % 8));
    Slave fresh(kAddress, kBaud, kHolding, kHoldingCount, kInput, kInputCount, kCounters,
                kCounterCount);
    TEST_ASSERT_EQUAL_UINT32(0, exchange(fresh, frame, length, out));
  }
}

void test_short_frames_get_no_answer() {
  const uint8_t bytes[] = {kAddress, 0x03, 0x00};
  uint8_t out[Slave::kMaxFrame];
  for (size_t length = 1; length <= 3; ++length) {
    Slave fresh(kAddress, kBaud, kHolding, kHoldingCount, kInput, kInputCount, kCounters,
                kCounterCount);
    TEST_ASSERT_EQUAL_UINT32(0, exchange(fresh, bytes, length, out));
  }
}

void test_no_frame_before_any_byte() {
  uint8_t out[Slave::kMaxFrame];
  TEST_ASSERT_FALSE(slave->frameReady(1000000));
  TEST_ASSERT_EQUAL_UINT32(0, slave->respond(out));
}

void test_respond_before_silence_gets_no_answer() {
  uint8_t request[8];
  uint8_t out[Slave::kMaxFrame];
  const uint32_t last = feedFrame(*slave, request, buildRead(request, kAddress, 0x03, 0, 1), 1000);
  TEST_ASSERT_FALSE(slave->frameReady(last + 10));
  TEST_ASSERT_EQUAL_UINT32(0, slave->respond(out));
}

void test_oversized_frame_gets_no_answer() {
  uint8_t out[Slave::kMaxFrame];
  uint32_t now = 1000;
  for (size_t i = 0; i < Slave::kMaxFrame + 10; ++i) {
    slave->feed(0x11, now);
    now += kByteGap;
  }
  TEST_ASSERT_TRUE(slave->frameReady(now + kSilent9600));
  TEST_ASSERT_EQUAL_UINT32(0, slave->respond(out));
}

// ---- Exceptions ------------------------------------------------------------------------

void test_unmapped_holding_register_gives_exception_02() {
  uint8_t request[8];
  uint8_t out[Slave::kMaxFrame];
  const size_t n = exchange(*slave, request, buildRead(request, kAddress, 0x03, 3, 1), out);
  assertException(out, n, 0x03, 0x02);
}

void test_unmapped_input_register_gives_exception_02() {
  uint8_t request[8];
  uint8_t out[Slave::kMaxFrame];
  const size_t n = exchange(*slave, request, buildRead(request, kAddress, 0x04, 3, 1), out);
  assertException(out, n, 0x04, 0x02);
}

void test_range_crossing_a_gap_gives_exception_02() {
  uint8_t request[8];
  uint8_t out[Slave::kMaxFrame];
  // Input 0..4 includes unmapped address 3 and 4, so the whole request is refused.
  const size_t n = exchange(*slave, request, buildRead(request, kAddress, 0x04, 0, 5), out);
  assertException(out, n, 0x04, 0x02);
}

void test_range_past_the_end_of_address_space_gives_exception_02() {
  uint8_t request[8];
  uint8_t out[Slave::kMaxFrame];
  const size_t n = exchange(*slave, request, buildRead(request, kAddress, 0x03, 0xFFFF, 2), out);
  assertException(out, n, 0x03, 0x02);
}

void test_quantity_zero_gives_exception_03() {
  uint8_t request[8];
  uint8_t out[Slave::kMaxFrame];
  const size_t n = exchange(*slave, request, buildRead(request, kAddress, 0x03, 0, 0), out);
  assertException(out, n, 0x03, 0x03);
}

void test_quantity_above_125_gives_exception_03() {
  uint8_t request[8];
  uint8_t out[Slave::kMaxFrame];
  const size_t n = exchange(*slave, request, buildRead(request, kAddress, 0x04, 0, 126), out);
  assertException(out, n, 0x04, 0x03);
}

void test_read_request_with_wrong_length_gives_exception_03() {
  uint8_t frame[4] = {kAddress, 0x03, 0, 0};
  uint8_t out[Slave::kMaxFrame];
  const size_t n = exchange(*slave, frame, withCrc(frame, 2), out);
  assertException(out, n, 0x03, 0x03);
}

void test_every_write_function_gives_exception_01_and_changes_nothing() {
  const uint8_t writes[] = {0x05, 0x06, 0x0F, 0x10, 0x16, 0x17};
  uint8_t out[Slave::kMaxFrame];
  for (size_t i = 0; i < sizeof(writes); ++i) {
    Slave fresh(kAddress, kBaud, kHolding, kHoldingCount, kInput, kInputCount, kCounters,
                kCounterCount);
    fresh.seed(99);
    fresh.tick(500);
    const Snapshot before = snapshot(fresh);

    // Plausible payloads of different lengths, all with a valid CRC and our address.
    uint8_t frame[32] = {kAddress, writes[i], 0x00, 0x00, 0xFF, 0x00};
    size_t body = 6;
    if (writes[i] == 0x0F || writes[i] == 0x10) {
      const uint8_t extra[] = {0x01, 0x12, 0x34};  // byte count 1 here is deliberately sloppy
      memcpy(frame + body, extra, sizeof(extra));
      body += sizeof(extra);
    } else if (writes[i] == 0x16) {
      const uint8_t extra[] = {0x00, 0x00};  // and mask, or mask
      memcpy(frame + body, extra, sizeof(extra));
      body += sizeof(extra);
    } else if (writes[i] == 0x17) {
      const uint8_t extra[] = {0x00, 0x01, 0x00, 0x01, 0x02, 0x00, 0x2A};
      memcpy(frame + body, extra, sizeof(extra));
      body += sizeof(extra);
    }
    const size_t n = exchange(fresh, frame, withCrc(frame, body), out);
    assertException(out, n, writes[i], 0x01);

    assertSameSnapshot(before, snapshot(fresh));
  }
}

void test_other_unsupported_functions_give_exception_01() {
  const uint8_t others[] = {0x01, 0x02, 0x07, 0x2B, 0x7F};
  uint8_t out[Slave::kMaxFrame];
  for (size_t i = 0; i < sizeof(others); ++i) {
    Slave fresh(kAddress, kBaud, kHolding, kHoldingCount, kInput, kInputCount, kCounters,
                kCounterCount);
    uint8_t request[8];
    const size_t n = exchange(fresh, request, buildRead(request, kAddress, others[i], 0, 1), out);
    assertException(out, n, others[i], 0x01);
  }
}

void test_reads_do_not_change_values() {
  uint8_t request[8];
  uint8_t out[Slave::kMaxFrame];
  slave->seed(5);
  slave->tick(500);
  const Snapshot before = snapshot(*slave);
  exchange(*slave, request, buildRead(request, kAddress, 0x03, 0, 3), out);
  exchange(*slave, request, buildRead(request, kAddress, 0x04, 0, 3), out);
  assertSameSnapshot(before, snapshot(*slave));
}

// ---- Frame timing ----------------------------------------------------------------------

void test_silent_interval_values() {
  TEST_ASSERT_EQUAL_UINT32(4011, Slave::silentIntervalMicros(9600));
  TEST_ASSERT_EQUAL_UINT32(2006, Slave::silentIntervalMicros(19200));
  TEST_ASSERT_EQUAL_UINT32(1750, Slave::silentIntervalMicros(19201));
  TEST_ASSERT_EQUAL_UINT32(1750, Slave::silentIntervalMicros(38400));
  TEST_ASSERT_EQUAL_UINT32(1750, Slave::silentIntervalMicros(115200));
}

void test_frame_boundary_at_9600_baud() {
  slave->feed(kAddress, 1000);
  TEST_ASSERT_FALSE(slave->frameReady(1000));
  TEST_ASSERT_FALSE(slave->frameReady(1000 + kSilent9600 - 1));
  TEST_ASSERT_TRUE(slave->frameReady(1000 + kSilent9600));
}

void test_frame_boundary_above_19200_baud_is_1750_us() {
  const uint32_t bauds[] = {38400, 115200};
  for (size_t i = 0; i < sizeof(bauds) / sizeof(bauds[0]); ++i) {
    Slave fast(kAddress, bauds[i], kHolding, kHoldingCount, kInput, kInputCount, kCounters,
               kCounterCount);
    fast.feed(kAddress, 5000);
    TEST_ASSERT_FALSE(fast.frameReady(5000 + 1749));
    TEST_ASSERT_TRUE(fast.frameReady(5000 + 1750));
  }
}

void test_frame_boundary_at_19200_baud_uses_character_time() {
  Slave haunted(1, 19200, kHolding, kHoldingCount, kInput, kInputCount, kCounters, kCounterCount);
  haunted.feed(1, 5000);
  TEST_ASSERT_FALSE(haunted.frameReady(5000 + 2005));
  TEST_ASSERT_TRUE(haunted.frameReady(5000 + 2006));
}

void test_gap_shorter_than_silence_keeps_one_frame() {
  uint8_t request[8];
  uint8_t out[Slave::kMaxFrame];
  const size_t length = buildRead(request, kAddress, 0x03, 0, 1);
  uint32_t now = 1000;
  for (size_t i = 0; i < length; ++i) {
    slave->feed(request[i], now);
    now += kSilent9600 - 1;  // just inside the interval
  }
  now -= kSilent9600 - 1;
  TEST_ASSERT_TRUE(slave->frameReady(now + kSilent9600));
  TEST_ASSERT_EQUAL_UINT32(7, slave->respond(out));
}

void test_gap_of_silence_splits_the_frame() {
  uint8_t request[8];
  uint8_t out[Slave::kMaxFrame];
  const size_t length = buildRead(request, kAddress, 0x03, 0, 1);
  uint32_t now = feedFrame(*slave, request, 4, 1000);
  now += kSilent9600;  // exactly the silent interval: the first part is a finished frame
  const uint32_t last = feedFrame(*slave, request + 4, length - 4, now);
  TEST_ASSERT_TRUE(slave->frameReady(last + kSilent9600));
  TEST_ASSERT_EQUAL_UINT32(0, slave->respond(out));  // the tail alone is not a valid frame
}

void test_timing_survives_micros_wraparound() {
  const uint32_t start = 0xFFFFFFFFu - 50;
  slave->feed(kAddress, start);
  TEST_ASSERT_FALSE(slave->frameReady(start + kSilent9600 - 1));
  TEST_ASSERT_TRUE(slave->frameReady(start + kSilent9600));
}

// ---- Drift and counters ----------------------------------------------------------------

void test_drift_stays_within_bounds() {
  slave->seed(12345);
  for (int i = 0; i < 2000; ++i) {
    slave->tick(500);
    uint16_t v = 0;
    TEST_ASSERT_TRUE(slave->readInput(0, &v));
    TEST_ASSERT_TRUE(v >= 2301 - 15 && v <= 2301 + 15);
    TEST_ASSERT_TRUE(slave->readInput(1, &v));
    TEST_ASSERT_TRUE(v >= 5000 - 3 && v <= 5000 + 3);
    TEST_ASSERT_TRUE(slave->readInput(2, &v));
    TEST_ASSERT_EQUAL_UINT16(8, v);  // constant input register
  }
}

void test_drift_actually_moves() {
  slave->seed(1);
  bool moved = false;
  for (int i = 0; i < 50 && !moved; ++i) {
    slave->tick(500);
    uint16_t v = 0;
    slave->readInput(0, &v);
    moved = v != 2301;
  }
  TEST_ASSERT_TRUE(moved);
}

void test_same_seed_gives_same_drift() {
  Slave a(kAddress, kBaud, kHolding, kHoldingCount, kInput, kInputCount, kCounters, kCounterCount);
  Slave b(kAddress, kBaud, kHolding, kHoldingCount, kInput, kInputCount, kCounters, kCounterCount);
  a.seed(42);
  b.seed(42);
  for (int i = 0; i < 20; ++i) {
    a.tick(500);
    b.tick(500);
    uint16_t va = 0;
    uint16_t vb = 0;
    a.readInput(0, &va);
    b.readInput(0, &vb);
    TEST_ASSERT_EQUAL_UINT16(va, vb);
  }
}

void test_seed_zero_does_not_freeze_the_generator() {
  slave->seed(0);
  bool moved = false;
  for (int i = 0; i < 50 && !moved; ++i) {
    slave->tick(500);
    uint16_t v = 0;
    slave->readInput(0, &v);
    moved = v != 2301;
  }
  TEST_ASSERT_TRUE(moved);
}

void test_holding_registers_never_change() {
  const Snapshot before = snapshot(*slave);
  slave->seed(3);
  for (int i = 0; i < 200; ++i) {
    slave->tick(500);
  }
  const Snapshot after = snapshot(*slave);
  for (size_t a = 0; a < 16; ++a) {
    TEST_ASSERT_EQUAL(before.holdingMapped[a], after.holdingMapped[a]);
    TEST_ASSERT_EQUAL_UINT16(before.holding[a], after.holding[a]);
  }
}

void test_counter_is_monotonic_and_crosses_the_word_boundary() {
  uint32_t previous = counterValue(*slave);
  TEST_ASSERT_EQUAL_UINT32(0x0001FFF0u, previous);
  bool crossed = false;
  for (int i = 0; i < 400; ++i) {
    slave->tick(500);
    const uint32_t now = counterValue(*slave);
    TEST_ASSERT_TRUE(now >= previous);
    if ((previous >> 16) != (now >> 16)) {
      crossed = true;
    }
    previous = now;
  }
  TEST_ASSERT_TRUE(crossed);
  // 400 ticks * 500 ms * 100 per second = 20000 counts.
  TEST_ASSERT_EQUAL_UINT32(0x0001FFF0u + 20000u, previous);
}

void test_counter_keeps_fractional_remainders() {
  // 100 per second, 1 ms per tick: 0.1 count per tick. 1000 ticks must add exactly 100.
  const uint32_t before = counterValue(*slave);
  for (int i = 0; i < 1000; ++i) {
    slave->tick(1);
  }
  TEST_ASSERT_EQUAL_UINT32(before + 100u, counterValue(*slave));
}

void test_counter_does_not_change_on_zero_elapsed_or_reads() {
  uint8_t request[8];
  uint8_t out[Slave::kMaxFrame];
  const uint32_t before = counterValue(*slave);
  slave->tick(0);
  exchange(*slave, request, buildRead(request, kAddress, 0x04, 10, 2), out);
  TEST_ASSERT_EQUAL_UINT32(before, counterValue(*slave));
}

void test_counter_values_reach_the_wire_in_order() {
  uint8_t request[8];
  uint8_t out[Slave::kMaxFrame];
  slave->tick(500);
  const uint32_t expected = counterValue(*slave);
  const size_t n = exchange(*slave, request, buildRead(request, kAddress, 0x04, 10, 2), out);
  TEST_ASSERT_EQUAL_UINT32(3 + 4 + 2, n);
  const uint32_t wire = (static_cast<uint32_t>(out[3]) << 24) | (static_cast<uint32_t>(out[4]) << 16) |
                        (static_cast<uint32_t>(out[5]) << 8) | out[6];
  TEST_ASSERT_EQUAL_UINT32(expected, wire);
}

int main(int, char**) {
  UNITY_BEGIN();

  RUN_TEST(test_crc16_example_from_requirement);
  RUN_TEST(test_crc16_empty_input_is_initial_value);

  RUN_TEST(test_valid_03_request_returns_holding_values);
  RUN_TEST(test_valid_03_request_single_sparse_register);
  RUN_TEST(test_valid_04_request_returns_input_values);
  RUN_TEST(test_valid_04_request_matches_readInput_for_live_registers);
  RUN_TEST(test_slave_answers_two_requests_in_a_row);

  RUN_TEST(test_wrong_address_gets_no_answer);
  RUN_TEST(test_wrong_address_with_write_function_gets_no_answer);
  RUN_TEST(test_bad_crc_gets_no_answer);
  RUN_TEST(test_any_single_flipped_bit_gets_no_answer);
  RUN_TEST(test_short_frames_get_no_answer);
  RUN_TEST(test_no_frame_before_any_byte);
  RUN_TEST(test_respond_before_silence_gets_no_answer);
  RUN_TEST(test_oversized_frame_gets_no_answer);

  RUN_TEST(test_unmapped_holding_register_gives_exception_02);
  RUN_TEST(test_unmapped_input_register_gives_exception_02);
  RUN_TEST(test_range_crossing_a_gap_gives_exception_02);
  RUN_TEST(test_range_past_the_end_of_address_space_gives_exception_02);
  RUN_TEST(test_quantity_zero_gives_exception_03);
  RUN_TEST(test_quantity_above_125_gives_exception_03);
  RUN_TEST(test_read_request_with_wrong_length_gives_exception_03);
  RUN_TEST(test_every_write_function_gives_exception_01_and_changes_nothing);
  RUN_TEST(test_other_unsupported_functions_give_exception_01);
  RUN_TEST(test_reads_do_not_change_values);

  RUN_TEST(test_silent_interval_values);
  RUN_TEST(test_frame_boundary_at_9600_baud);
  RUN_TEST(test_frame_boundary_above_19200_baud_is_1750_us);
  RUN_TEST(test_frame_boundary_at_19200_baud_uses_character_time);
  RUN_TEST(test_gap_shorter_than_silence_keeps_one_frame);
  RUN_TEST(test_gap_of_silence_splits_the_frame);
  RUN_TEST(test_timing_survives_micros_wraparound);

  RUN_TEST(test_drift_stays_within_bounds);
  RUN_TEST(test_drift_actually_moves);
  RUN_TEST(test_same_seed_gives_same_drift);
  RUN_TEST(test_seed_zero_does_not_freeze_the_generator);
  RUN_TEST(test_holding_registers_never_change);
  RUN_TEST(test_counter_is_monotonic_and_crosses_the_word_boundary);
  RUN_TEST(test_counter_keeps_fractional_remainders);
  RUN_TEST(test_counter_does_not_change_on_zero_elapsed_or_reads);
  RUN_TEST(test_counter_values_reach_the_wire_in_order);

  return UNITY_END();
}
