// CRC-16/MODBUS: polynomial 0xA001 (reflected), initial value 0xFFFF.
// Plain C++, no Arduino dependency.
#ifndef NECROBAUD_CRC16_H
#define NECROBAUD_CRC16_H

#include <stddef.h>
#include <stdint.h>

// Returns the CRC of `length` bytes at `data`. On the wire it is sent low byte first.
// Example: 01 03 00 00 00 0A gives 0xCDC5, sent as C5 CD.
uint16_t crc16(const uint8_t* data, size_t length);

#endif // NECROBAUD_CRC16_H
