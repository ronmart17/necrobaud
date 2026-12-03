// Register table lookup. Lookup code only.
//
// The table types (RegisterKind, RegisterEntry, CounterEntry) are defined by the generated
// headers include/registers_*.h behind the NECROBAUD_REGISTER_TYPES guard. This header
// includes the same guard so the Slave can be compiled and tested with an injected table and
// no profile. The block below must stay identical to the one the generator emits
// (scripts/gen-firmware-registers.mjs).
#ifndef NECROBAUD_REGISTERS_H
#define NECROBAUD_REGISTERS_H

#include <stddef.h>
#include <stdint.h>

#ifndef NECROBAUD_REGISTER_TYPES
#define NECROBAUD_REGISTER_TYPES

enum RegisterKind : uint8_t {
  REG_CONSTANT = 0,   // never changes
  REG_DRIFT = 1,      // base +/- drift, refreshed every 500 ms
  REG_COUNTER_HI = 2, // high word of a 32-bit counter that only grows
  REG_COUNTER_LO = 3, // low word of a 32-bit counter that only grows
};

struct RegisterEntry {
  uint16_t address;
  uint16_t base;
  uint16_t drift;
  RegisterKind kind;
};

// A 32-bit counter in input registers start (high word) and start + 1 (low word).
struct CounterEntry {
  uint16_t start;
  uint32_t base;
  uint16_t perSecond;
};

#endif // NECROBAUD_REGISTER_TYPES

// Index of the entry with `address` in `table`, or -1 when the address is not mapped.
inline int findRegister(const RegisterEntry* table, size_t count, uint16_t address) {
  if (table == nullptr) {
    return -1;
  }
  for (size_t i = 0; i < count; ++i) {
    if (table[i].address == address) {
      return static_cast<int>(i);
    }
  }
  return -1;
}

// Index of the counter whose high word is at `start`, or -1.
inline int findCounter(const CounterEntry* table, size_t count, uint16_t start) {
  if (table == nullptr) {
    return -1;
  }
  for (size_t i = 0; i < count; ++i) {
    if (table[i].start == start) {
      return static_cast<int>(i);
    }
  }
  return -1;
}

#endif // NECROBAUD_REGISTERS_H
