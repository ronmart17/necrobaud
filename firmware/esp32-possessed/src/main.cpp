// Arduino glue for the Necrobaud demo firmware.
// This firmware is a demo stand-in that emulates a legacy device. It is not a real inverter or meter.
//
// Quiet boot: nothing is ever printed on Serial except Modbus responses. No banner, no debug.
// All Modbus logic lives in lib/slave (no Arduino dependency).
#include <Arduino.h>
#include <esp_system.h>

#include "profile.h"
#include "slave.h"

#ifndef LED_PIN
#define LED_PIN 2
#endif

static constexpr uint32_t kDriftIntervalMs = 500;
static constexpr uint32_t kLedBlinkMs = 30;

static Slave slave(NECROBAUD_SLAVE_ADDRESS, NECROBAUD_BAUD, NECROBAUD_HOLDING_TABLE,
                   NECROBAUD_HOLDING_COUNT, NECROBAUD_INPUT_TABLE, NECROBAUD_INPUT_COUNT,
                   NECROBAUD_COUNTER_TABLE, NECROBAUD_COUNTER_COUNT);

static uint8_t response[Slave::kMaxFrame];
static uint32_t lastTickMs = 0;
static uint32_t ledOffAtMs = 0;
static bool ledOn = false;

void setup() {
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);
  Serial.begin(NECROBAUD_BAUD, NECROBAUD_SERIAL_CONFIG);
  slave.seed(esp_random());
  lastTickMs = millis();
}

void loop() {
  // Feed every pending byte, stamped with the current time.
  while (Serial.available() > 0) {
    const int value = Serial.read();
    if (value >= 0) {
      slave.feed(static_cast<uint8_t>(value), micros());
    }
  }

  // Poll every pass: the Slave drops an unanswered frame if a late byte arrives.
  if (slave.frameReady(micros())) {
    const size_t length = slave.respond(response);
    if (length > 0) {
      Serial.write(response, length);
      digitalWrite(LED_PIN, HIGH);
      ledOn = true;
      ledOffAtMs = millis() + kLedBlinkMs;
    }
  }

  const uint32_t nowMs = millis();

  if (ledOn && static_cast<int32_t>(nowMs - ledOffAtMs) >= 0) {
    digitalWrite(LED_PIN, LOW);
    ledOn = false;
  }

  const uint32_t elapsedMs = nowMs - lastTickMs;
  if (elapsedMs >= kDriftIntervalMs) {
    slave.tick(elapsedMs);
    lastTickMs = nowMs;
  }
}
