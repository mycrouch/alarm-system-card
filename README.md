# Alarm System Card

A Home Assistant Lovelace card for the hardware behind your alarm: the hub and its keypads, with health, delays, volumes and the maintenance buttons in one place. Built for Eufy HomeBase via the Eufy Security integration, but any entities of the right domains work.

| Wide column | Narrow column or phone | Siren sounding |
| --- | --- | --- |
| ![Wide](images/wide.png) | ![Narrow](images/narrow.png) | ![Alarm](images/alarm.png) |

## Features

- **Hub and keypads at a glance.** Connected or offline, siren on or off, keypad battery and charging, and keypad Wi-Fi signal (from the Eufy debug sensor).
- **Status pill.** Connected and the alarm mode, amber when a keypad battery is low, red when the hub is offline or the siren is sounding.
- **Delays.** Arm and entry delay steppers that respect each number's min, max and step.
- **Volumes.** Siren and prompt sliders.
- **Safe actions.** Test siren and Reboot need a press and hold (2 s by default) with a filling ring; Silence is a single tap.
- **Adapts to the column** and has a **GUI editor**.

## Installation

### HACS (custom repository)

1. In HACS, open the menu and choose **Custom repositories**.
2. Add `https://github.com/mycrouch/alarm-system-card` with the type **Dashboard**.
3. Install **Alarm System Card** and reload your browser.

### Manual

Copy `alarm-system-card.js` to `/config/www/` and add it as a dashboard resource (`/local/alarm-system-card.js`, type **JavaScript module**).

## Configuration

```yaml
type: custom:alarm-system-card
title: Alarm system
alarm: alarm_control_panel.home_base      # optional, mode shown in the pill
hold_ms: 2000                              # hold time for Test siren and Reboot
base:
  name: Home Base
  connected: binary_sensor.home_base_connected
  siren: binary_sensor.home_base_alarm
  trigger: button.home_base_trigger_alarm  # Test siren (hold)
  reset: button.home_base_reset_alarm      # Silence (tap)
  reboot: button.home_base_reboot          # Reboot hub (hold)
  arm_delay: number.home_base_alarm_arm_delay
  entry_delay: number.home_base_alarm_delay
  siren_volume: number.home_base_alarm_volume
  prompt_volume: number.home_base_prompt_volume
keypads:
  - name: Entryway keypad
    battery_low: binary_sensor.entryway_keypad_battery_low
    debug: binary_sensor.entryway_keypad_debug_device   # optional, for Wi-Fi signal
```

Every entity is optional; sections without entities are hidden.

## Licence

MIT
