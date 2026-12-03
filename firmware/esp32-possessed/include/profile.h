// Profile selection for the Necrobaud demo firmware.
// This firmware is a demo stand-in that emulates a legacy device. It is not a real inverter or meter.
//
// Exactly one of PROFILE_POSSESSED or PROFILE_HAUNTED must be defined (platformio.ini does this
// per environment). This header then provides:
//   NECROBAUD_BAUD          serial baud rate
//   NECROBAUD_SERIAL_CONFIG Arduino serial framing constant (SERIAL_8E1 or SERIAL_8N1)
//   NECROBAUD_SLAVE_ADDRESS Modbus slave address
//   NECROBAUD_HOLDING_*, NECROBAUD_INPUT_*, NECROBAUD_COUNTER_* : the generated register tables
//
// NECROBAUD_SERIAL_CONFIG is only expanded by Arduino code (src/main.cpp), where SERIAL_8E1 and
// SERIAL_8N1 exist. Native tests may include this header without using it.

#ifndef NECROBAUD_PROFILE_H
#define NECROBAUD_PROFILE_H

#if defined(PROFILE_POSSESSED) && defined(PROFILE_HAUNTED)
#error "Define only one of PROFILE_POSSESSED or PROFILE_HAUNTED."
#endif

#if defined(PROFILE_POSSESSED)

#include "registers_possessed.h"

#define NECROBAUD_PROFILE_NAME "possessed"
#define NECROBAUD_BAUD 9600UL
#define NECROBAUD_SERIAL_CONFIG SERIAL_8E1
#define NECROBAUD_SLAVE_ADDRESS 17

#define NECROBAUD_HOLDING_TABLE possessed_holding
#define NECROBAUD_HOLDING_COUNT POSSESSED_HOLDING_COUNT
#define NECROBAUD_INPUT_TABLE possessed_input
#define NECROBAUD_INPUT_COUNT POSSESSED_INPUT_COUNT
#define NECROBAUD_COUNTER_TABLE possessed_counters
#define NECROBAUD_COUNTER_COUNT POSSESSED_COUNTER_COUNT

#elif defined(PROFILE_HAUNTED)

#include "registers_haunted.h"

#define NECROBAUD_PROFILE_NAME "haunted"
#define NECROBAUD_BAUD 19200UL
#define NECROBAUD_SERIAL_CONFIG SERIAL_8N1
#define NECROBAUD_SLAVE_ADDRESS 1

#define NECROBAUD_HOLDING_TABLE haunted_holding
#define NECROBAUD_HOLDING_COUNT HAUNTED_HOLDING_COUNT
#define NECROBAUD_INPUT_TABLE haunted_input
#define NECROBAUD_INPUT_COUNT HAUNTED_INPUT_COUNT
#define NECROBAUD_COUNTER_TABLE haunted_counters
#define NECROBAUD_COUNTER_COUNT HAUNTED_COUNTER_COUNT

#else
#error "No profile selected: define PROFILE_POSSESSED or PROFILE_HAUNTED (see platformio.ini)."
#endif

#endif // NECROBAUD_PROFILE_H
