#include "../original.h"

// 00439850
/* WARNING: Removing unreachable block (ram,0x004398be) */
/* WARNING: Removing unreachable block (ram,0x004398c8) */
/* Follow a moving target: 1 in range, 2 gone, aboard a vehicle or too long, 3 no route */

undefined4 step_combat_pursuit(T_person *person,int distance)

{
  ushort *puVar1;
  short *psVar2;
  int iVar3;
  T_object *poVar4;
  ushort uVar5;
  uint uVar6;
  uint uVar7;
  T_object *poVar8;
  undefined1 uVar9;

  uVar9 = 0;
  if ((person->assignment & 0x10) != 0) {
    person->assignment = person->assignment & 0xffef;
    uVar6 = person->flags4 & 0xfffefff8;
    person->flags4 = uVar6;
    person->flags4 = uVar6 | 0x10000;
    start_walking(person);
    poVar8 = object_by_id[(short)person->target];
    puVar1 = &poVar8->x;
    set_planned_person_destination(person,puVar1);
    uVar6 = (uint)(ushort)(*puVar1 - person->x);
    uVar7 = (uint)(ushort)(poVar8->y - person->y);
    if (0x7fff < uVar6) {
      uVar6 = uVar6 - 0x10000;
    }
    if (0x7fff < uVar7) {
      uVar7 = uVar7 - 0x10000;
    }
    uVar5 = calc_angle(uVar6,-uVar7);
    uVar5 = uVar5 & 0x7ff;
    uVar6 = person->flags2;
    if ((uVar6 & 0x80) != 0) {
      person->turn_x = uVar5;
    }
    person->heading = uVar5;
    if ((uVar6 & 0x8000) != 0) {
      uVar5 = uVar5 + 0x400 & 0x7ff;
    }
    person->angle = uVar5;
    person->flags2 = uVar6 | 0x200;
  }
  poVar8 = (T_object *)0x0;
  if (((person->target != 0) && (poVar4 = object_by_id[person->target], (poVar4->flags2 & 1) == 0))
     && (poVar4->class != 0)) {
    poVar8 = poVar4;
  }
  if ((poVar8 != (T_object *)0x0) &&
     ((*(short *)&poVar8->field_0x9f == 0 || ((person_types[person->model].flags & 0x2000) != 0))))
  {
    psVar2 = &person->timer;
    *psVar2 = *psVar2 + -1;
    if (*psVar2 != 0) {
      iVar3 = distance / 2 + 0x38;
      uVar6 = (int)(short)person->goal_x - (int)(short)poVar8->x;
      uVar7 = (int)uVar6 >> 0x1f;
      if ((iVar3 <= (int)((uVar6 ^ uVar7) - uVar7)) ||
         (uVar6 = (int)(short)person->goal_y - (int)(short)poVar8->y, uVar7 = (int)uVar6 >> 0x1f,
         iVar3 <= (int)((uVar6 ^ uVar7) - uVar7))) {
        set_planned_person_destination(person,&poVar8->x);
      }
      uVar6 = (int)(short)person->goal_x - (int)(short)person->x;
      uVar7 = (int)uVar6 >> 0x1f;
      if (((int)((uVar6 ^ uVar7) - uVar7) < distance + 0x38) &&
         (uVar6 = (int)(short)person->goal_y - (int)(short)person->y, uVar7 = (int)uVar6 >> 0x1f,
         (int)((uVar6 ^ uVar7) - uVar7) < distance + 0x38)) {
        uVar9 = 1;
      }
      goto LAB_004399e2;
    }
  }
  uVar9 = 2;
LAB_004399e2:
  uVar6 = person->flags4;
  if ((uVar6 & 0x10000000) != 0) {
    uVar6 = uVar6 & 0xefffffff;
    uVar9 = 3;
    person->flags4 = uVar6;
  }
  return CONCAT31((int3)(uVar6 >> 8),uVar9);
}
