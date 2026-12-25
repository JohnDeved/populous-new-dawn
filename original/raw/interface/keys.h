// Keys and mouse buttons. keys_held, keys_down and keys_up go by scan code, 0xf0 to 0xf2 is the mouse
#pragma once
#include "../original.h"

enum { ON_PRESS = 1, WHILE_HELD = 2, ON_RELEASE = 4, SCAN_CODE = 8 };  // key_binding.events
enum { SHIFT = 1, CTRL = 2, ALT = 4, ANY_MODIFIER = 0x40 };            // key_binding.modifiers
enum { LEFT_BUTTON = 0xf0, RIGHT_BUTTON, MIDDLE_BUTTON };
enum { INPUT_LOCKED = 0x10000000, LOCK_REQUESTED = 0x8000000, UNLOCK_REQUESTED = 0x4000000,
       STATISTICS_OPEN = 0x20 };                                       // level_flags_1

#define SMALL static inline __attribute__((always_inline))

SMALL int key_is_down(int key) { return keys_down[key] && !keys_up[key]; }

// Shift, Ctrl and Alt as key_binding.modifiers counts them, without left and right
SMALL int modifiers(void)
{
  return (modifier_keys & 3 ? SHIFT : 0) | (modifier_keys & 0xc ? CTRL : 0) | (modifier_keys & 0x30 ? ALT : 0);
}

SMALL int binding_key(const T_key_binding *row)
{
  return row->events & SCAN_CODE ? row->key : key_layout_scan_code(0, row->key);
}

// Not for a tribe that is locked out of a network game, and some only with cheats
SMALL int binding_allowed(const T_key_binding *row)
{
  int locked_out = session_flags & 8 && struct_g2_ARRAY_00894cfe[DAT_00894cf5].field_0x1 & 4;
  return (!locked_out || row->gate & 1) && (!(row->gate & 2) || session_flags & 0x8000);
}

SMALL void remember_key(int key, int down)
{
  keys_held[key] = down;
  keys_down[key] = down != 0;
  keys_up[key] = down == 0;
}

// A key or button while a demo plays
SMALL void end_demo(int down)
{
  if (down && demo_flags & 4 && DAT_0098f750 != 3) stop_demo();
}
