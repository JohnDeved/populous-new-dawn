#include "../original.h"

// 004e0a30
/* Kill the Angel's target and throw it; with Bloodlust it loses only an eighth of its life */

uint32_t angel_strike_person(int param_1,T_person *person)

{
  ushort uVar1;
  short sVar2;
  uint uVar3;
  short sVar4;
  sbyte sVar5;

  uVar3 = person->flags2;
  person->flags4 = person->flags4 | 0x400;
  person->flags2 = uVar3 | 0x2000;
  person->flags2 = uVar3 | 0x82000;
  if (param_1 == 0) {
    uVar1 = person->heading;
    sVar5 = -1;
  }
  else {
    uVar1 = *(ushort *)(param_1 + 0x26);
    sVar5 = *(sbyte *)(param_1 + 0x2f);
  }
  add_velocity(&person->push_x,400,(int)(short)uVar1);
  person->push_height = 0x8a;
  if (((person->flags4 & 0x800) == 0) && (param_1 != 0)) {
    *(char *)(param_1 + 0xb2) = *(char *)(param_1 + 0xb2) + '\x01';
  }
  sVar2 = person->life;
  if ((PART(level_flags_2,3,1) & 4) == 0) {
    sVar4 = sVar2;
    if ((person->flags3 & 0x80000) != 0) {
      sVar4 = (short)((int)sVar2 >> ((byte)bloodlust_protection_shift & 0x1f));
    }
    person->life = sVar2 - sVar4;
    if ((person->tribe != -1) && (sVar5 != -1)) {
      person->damage_attacker = sVar5;
    }
  }
  if (*(char *)(param_1 + 0x7c) != '\0') {
    person->flags4 = person->flags4 | 0x80000000;
  }
  refresh_person_animation(person);
  return;
}
