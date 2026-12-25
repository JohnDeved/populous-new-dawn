#include "../original.h"

// 0051fce0
/* Per-turn work of order 28: attack one target and report when it is over */

undefined1 step_direct_attack(T_object *object,int param_2)

{
  byte bVar1;
  T_person *ppVar2;
  bool bVar3;
  char cVar4;
  byte bVar5;
  int iVar6;
  undefined1 uVar7;
  T_person *person;

  uVar7 = 0;
  person = (T_person *)0x0;
  if (((*(ushort *)(param_2 + 6) != 0) &&
      (ppVar2 = (T_person *)object_by_id[*(ushort *)(param_2 + 6)], (ppVar2->flags2 & 1) == 0)) &&
     (ppVar2->class != 0)) {
    person = ppVar2;
  }
  if ((person == (T_person *)0x0) || (person->life < 1)) {
    return 1;
  }
  cVar4 = step_attack_order((T_person *)object,(char *)param_2);
  if (cVar4 == '\0') {
    return 0;
  }
  if (object->model != 4) goto LAB_0051fe12;
  bVar3 = true;
  if ((person->life < 1) || ((person->flags2 & 0x10000) != 0)) {
LAB_0051fdfe:
    bVar3 = false;
  }
  else {
    bVar1 = object->tribe;
    if ((bVar1 == 0xff) || ((bVar5 = person->tribe, bVar5 == 0xff || (bVar1 == bVar5)))) {
      bVar5 = 1;
    }
    else {
      bVar5 = game_state.alliances[(char)bVar1] & '\x01' << (bVar5 & 0x1f);
    }
    if (((((bVar5 != 0) || (bVar1 == person->tribe)) || (person->tribe == 0xff)) ||
        ((iVar6 = spy_shows_tribe(person,(int)(char)bVar1), iVar6 != 0 ||
         (iVar6 = spy_shows_tribe((T_person *)object,(int)person->tribe), iVar6 != 0)))) ||
       ((person->flags4 & 0x1000) != 0)) goto LAB_0051fdfe;
    bVar1 = object->model;
    if (bVar1 == 4) {
      if (((((byte)game_state.game_flags & 2) != 0) || (person->model == 4)) || (person->model == 7)
         ) goto LAB_0051fe03;
      goto LAB_0051fdfe;
    }
    if (bVar1 == 6) {
      if ((((byte)game_state.game_flags & 2) != 0) && (person->model == 7)) goto LAB_0051fdfe;
    }
    else if ((bVar1 != 8) && (person->model == 8)) goto LAB_0051fdfe;
  }
LAB_0051fe03:
  if ((!bVar3) && ((*(byte *)(param_2 + 1) & 0x40) == 0)) {
    uVar7 = 1;
  }
LAB_0051fe12:
  if ((object->model != 6) && (person->vehicle != 0)) {
    return 1;
  }
  return uVar7;
}
