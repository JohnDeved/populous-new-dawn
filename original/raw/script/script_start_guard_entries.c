#include "../original.h"

// 00490440
/* Start a marker task for up to 4 entries */

void script_start_guard_entries(T_tribe *tribe,T_tribe_spscr *script)

{
  uint value;
  uint *entry;
  uint entries [4];

  script->code_position = script->code_position + 1;
  for (entry = entries; entry < entries + 4; entry = entry + 1) {
    value = script_read_value(tribe,script,&script->field_base[*script->code_position].kind);
    *entry = value;
    script->code_position = script->code_position + 1;
  }
  request_marker_task(tribe,entries[0],entries[1],entries[2],entries[3],
                      (tribe->computer_flags & 0x800) >> 0xb);
  tribe->computer_flags = tribe->computer_flags & 0xfffff7ff;
  return;
}
