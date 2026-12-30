#include "../original.h"

// 004da080
/* Take life from a person; Shield blocks it unless overridden, Bloodlust reduces it. */

void damage_person(T_person *person,char param_2,int param_3,char param_4)

{
  short sVar1;

  if (((PART(level_flags_2,3,1) & 4) == 0) && ((param_4 != '\0' || ((person->flags3 & 0x8000) == 0)))) {
    if ((person->flags3 & 0x80000) == 0) {
      sVar1 = (short)param_3;
    }
    else {
      sVar1 = (short)(param_3 >> ((byte)bloodlust_protection_shift & 0x1f));
    }
    person->life = person->life - sVar1;
    if ((person->tribe != -1) && (param_2 != -1)) {
      person->damage_attacker = param_2;
    }
  }
  return;
}
