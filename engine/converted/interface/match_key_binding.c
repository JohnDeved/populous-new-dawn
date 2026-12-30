#include "keys.h"

// 00489470
/* First binding row that fits a key, event and modifiers; returns its action. The original asks
   lists by key that it makes from the same table at its start */
int __attribute__((thiscall)) match_key_binding(void *lists, byte key, byte pressed, byte event)
{
  for (T_key_binding *row = default_key_bindings; row->key; row++) {
    int ignored = row->modifiers >> 3 & 7;
    if (row->events & WHILE_HELD || (row->events & (ON_PRESS | ON_RELEASE)) != event || binding_key(row) != key)
      continue;
    if (!(row->modifiers & ANY_MODIFIER) && (row->modifiers & 7 | ignored) != (pressed & 7 | ignored)) continue;
    if (binding_allowed(row) && (!row->condition || ((code *)row->condition)())) return row->action;
  }
  return 0;
}
