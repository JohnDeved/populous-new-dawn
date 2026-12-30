#include "../original.h"

// 00430f70
void set_message_spell(char param_1,byte param_2,char param_3)

{
  int iVar1;

  iVar1 = (int)param_1;
  messages[iVar1].spell = param_2;
  messages[iVar1].tribe = param_3 + 1;
  if ((message_kinds[(char)messages[iVar1].kind].flags & 0x80) != 0) {
    messages[iVar1].life = spell_table[(char)param_2].announce_time;
  }
  return;
}
