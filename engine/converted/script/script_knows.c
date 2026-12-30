#include "../original.h"

// 00492500
/* Command 1098: does the own tribe know a spell or building */

void script_knows(T_tribe *tribe,T_tribe_spscr *script)

{
  ushort word;
  T_script_field *fields;
  uint known_type;
  int permission;
  ushort *next;
  ushort *code;
  int kind;

  code = script->code_position;
  next = code + 1;
  script->code_position = next;
  word = *next;
  if (word == 1099) {
    kind = 0xb;
  }
  else if (word == 0x44c) {
    kind = 2;
  }
  code = code + 2;
  script->code_position = code;
  known_type = script_read_value(tribe,script,&script->field_base[*code].kind);
  code = script->code_position;
  script->code_position = code + 1;
  word = code[1];
  script->code_position = code + 2;
  fields = script->field_base;
  if (kind == 0xb) {
    permission = spell_payment_type(known_type,(int)tribe->index);
  }
  else {
    permission = building_permission(known_type,(int)tribe->index);
  }
  if ((permission != 3) && (permission != 2)) {
    script->variables[fields[word].value] = 0;
    return;
  }
  script->variables[fields[word].value] = 1;
  return;
}
