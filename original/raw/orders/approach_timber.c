#include "../original.h"

// 004392a0
/* WARNING: Removing unreachable block (ram,0x004392fb) */
/* WARNING: Removing unreachable block (ram,0x00439305) */
/* Walk to the targeted tree or log: 1 on arrival, 2 if it is gone */

undefined4 approach_timber(T_person *person)

{
  ushort *puVar1;
  ushort extraout_AX;
  ushort uVar2;
  undefined4 in_EAX;
  undefined2 uVar6;
  uint uVar3;
  undefined2 extraout_var;
  T_object *poVar4;
  int iVar5;
  T_object *poVar7;
  uint uVar8;
  undefined1 uVar9;

  uVar9 = 0;
  uVar6 = (undefined2)((uint)in_EAX >> 0x10);
  if ((person->assignment & 0x10) != 0) {
    person->assignment = person->assignment & 0xffef;
    start_walking(person);
    poVar4 = object_by_id[(short)person->target];
    puVar1 = &poVar4->x;
    set_planned_person_destination(person,puVar1);
    uVar8 = (uint)(ushort)(*puVar1 - person->x);
    uVar3 = (uint)(ushort)(poVar4->y - person->y);
    if (0x7fff < uVar8) {
      uVar8 = uVar8 - 0x10000;
    }
    if (0x7fff < uVar3) {
      uVar3 = uVar3 - 0x10000;
    }
    calc_angle(uVar8,-uVar3);
    uVar2 = extraout_AX & 0x7ff;
    if ((person->flags2 & 0x80) != 0) {
      person->turn_x = uVar2;
    }
    person->heading = uVar2;
    if ((person->flags2 & 0x8000) != 0) {
      uVar2 = uVar2 + 0x400 & 0x7ff;
    }
    person->angle = uVar2;
    uVar6 = extraout_var;
  }
  uVar2 = person->target;
  poVar4 = (T_object *)CONCAT22(uVar6,uVar2);
  poVar7 = (T_object *)0x0;
  if (((uVar2 != 0) && (poVar4 = object_by_id[uVar2], (poVar4->flags2 & 1) == 0)) &&
     (poVar4->class != 0)) {
    poVar7 = poVar4;
  }
  if (poVar7 == (T_object *)0x0) {
    uVar9 = 2;
  }
  else if ((person->counter & 1) == 0) {
    uVar8 = (int)(short)person->goal_x - (int)(short)person->x;
    uVar3 = (int)uVar8 >> 0x1f;
    poVar4 = (T_object *)((uVar8 ^ uVar3) - uVar3);
    if ((0x6f < (int)poVar4) ||
       (uVar8 = (int)(short)person->goal_y - (int)(short)person->y, uVar3 = (int)uVar8 >> 0x1f,
       iVar5 = (uVar8 ^ uVar3) - uVar3, poVar4 = (T_object *)CONCAT31((int3)((uint)iVar5 >> 8),1),
       0x6f < iVar5)) {
      poVar4 = (T_object *)((uint)poVar4 & 0xffffff00);
    }
    if ((char)poVar4 != '\0') {
      return CONCAT31((int3)((uint)poVar4 >> 8),1);
    }
  }
  return CONCAT31((int3)((uint)poVar4 >> 8),uVar9);
}
