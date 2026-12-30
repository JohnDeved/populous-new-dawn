#include "keys.h"

// 00489520
/* Call the function of every held-key row that fits */
void __attribute__((thiscall)) run_held_key_bindings(void *lists, uint8_t *held, byte pressed)
{
  for (T_key_binding *row = default_key_bindings; row->key; row++)
    if (row->events & WHILE_HELD && (row->modifiers == pressed || row->modifiers == ANY_MODIFIER) &&
        held[binding_key(row)] && binding_allowed(row) && row->condition)
      ((code *)row->condition)(row->action);
}
