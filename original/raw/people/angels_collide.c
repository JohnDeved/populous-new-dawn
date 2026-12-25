#include "../original.h"

// 004e0830
/* Two Angels strike each other */

uint32_t angels_collide(T_person *person,T_person *person2)

{
  sbyte sVar1;
  uint uVar2;
  bool bVar3;
  bool bVar4;
  bool bVar5;
  short sVar6;
  short sVar7;
  int iVar8;
  short sVar9;
  int iVar10;

  sVar6 = person->life;
  bVar3 = false;
  iVar8 = (int)sVar6;
  sVar9 = person2->life;
  iVar10 = (int)sVar9;
  bVar5 = false;
  if (iVar10 < iVar8) {
    bVar4 = true;
  }
  else {
    bVar4 = false;
    if (iVar10 <= iVar8) {
      bVar3 = true;
      bVar4 = false;
    }
  }
  if (bVar3) {
    bVar5 = true;
    if ((PART(level_flags_2,3,1) & 4) == 0) {
      sVar7 = sVar6;
      if ((person->flags3 & 0x80000) != 0) {
        sVar7 = (short)(iVar8 >> ((byte)bloodlust_protection_shift & 0x1f));
      }
      person->life = sVar6 - sVar7;
      if ((PART(level_flags_2,3,1) & 4) == 0) {
        if ((person2->flags3 & 0x80000) != 0) {
          sVar9 = (short)(iVar10 >> ((byte)bloodlust_protection_shift & 0x1f));
        }
        person2->life = person2->life - sVar9;
      }
    }
    *(byte *)(person->orders + 4) = (byte)person->orders[4] | 1;
  }
  else {
    if (!bVar4) {
      sVar1 = person2->tribe;
      if ((PART(level_flags_2,3,1) & 4) == 0) {
        if ((person->flags3 & 0x80000) != 0) {
          sVar9 = (short)(iVar10 >> ((byte)bloodlust_protection_shift & 0x1f));
        }
        person->life = sVar6 - sVar9;
        if ((person->tribe != -1) && (sVar1 != -1)) {
          person->damage_attacker = sVar1;
        }
      }
      sVar1 = person->tribe;
      if ((PART(level_flags_2,3,1) & 4) == 0) {
        if ((person2->flags3 & 0x80000) != 0) {
          sVar6 = (short)(iVar8 >> ((byte)bloodlust_protection_shift & 0x1f));
        }
        person2->life = person2->life - sVar6;
        if ((person2->tribe != -1) && (sVar1 != -1)) {
          person2->damage_attacker = sVar1;
        }
      }
      *(byte *)(person->orders + 4) = (byte)person->orders[4] | 1;
      goto LAB_004e09a8;
    }
    sVar1 = person->tribe;
    if ((PART(level_flags_2,3,1) & 4) == 0) {
      if ((person2->flags3 & 0x80000) != 0) {
        sVar6 = (short)(iVar8 >> ((byte)bloodlust_protection_shift & 0x1f));
      }
      person2->life = person2->life - sVar6;
      if ((person2->tribe != -1) && (sVar1 != -1)) {
        person2->damage_attacker = sVar1;
      }
    }
    sVar1 = person2->tribe;
    if ((PART(level_flags_2,3,1) & 4) == 0) {
      if ((person->flags3 & 0x80000) != 0) {
        sVar9 = (short)(iVar10 >> ((byte)bloodlust_protection_shift & 0x1f));
      }
      person->life = person->life - sVar9;
      if ((person->tribe != -1) && (sVar1 != -1)) {
        person->damage_attacker = sVar1;
      }
    }
  }
  *(byte *)(person2->orders + 4) = (byte)person2->orders[4] | 1;
LAB_004e09a8:
  if (bVar5) {
    uVar2 = person->flags2;
    person->flags2 = uVar2 | 0x2000;
    person->flags2 = uVar2 | 0x82000;
    add_velocity(&person->push_x,800,(int)(short)person2->angle);
    person->push_height = 0x8a;
    person2->disguise = person2->disguise + 1;
  }
  uVar2 = person2->flags2;
  person2->flags2 = uVar2 | 0x2000;
  person2->flags2 = uVar2 | 0x82000;
  add_velocity(&person2->push_x,800,(int)(short)person->angle);
  person2->push_height = 0x8a;
  person->disguise = person->disguise + 1;
  return;
}
