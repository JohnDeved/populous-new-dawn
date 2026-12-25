#include "../original.h"

// 00439a00
/* Order 13: a Spy sets a tree on fire */

undefined4 step_spy_tree_sabotage(T_person *person,int param_2)

{
  ushort uVar1;
  T_object *poVar2;
  char cVar3;
  bool bVar4;
  short sVar5;
  int iVar6;
  uint uVar7;
  uint uVar8;
  T_object *poVar9;

  switch(person->substate) {
  case 0:
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      start_walking(person);
    }
    if (((person->counter & 1) == 0) &&
       (cVar3 = person_reached_order(person,(byte *)param_2), cVar3 != '\0')) {
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
      return 0;
    }
    break;
  case 1:
    iVar6 = nearest_object_in_cell(5,0xb,param_2 + 6,&person->x);
    if ((iVar6 == 0) && (iVar6 = tree_in_cell(param_2 + 6), iVar6 == 0)) {
      person->target = 0;
      return 1;
    }
    uVar1 = *(ushort *)(iVar6 + 0x24);
    person->flags2 = person->flags2 | 0x40000000;
    person->target = uVar1;
    person->substate = 2;
    return 0;
  case 2:
    poVar9 = (T_object *)0x0;
    if (((person->target != 0) && (poVar2 = object_by_id[person->target], (poVar2->flags2 & 1) == 0)
        ) && (poVar2->class != 0)) {
      poVar9 = poVar2;
    }
    if (poVar9 == (T_object *)0x0) {
      person->substate = 0;
      person->flags2 = person->flags2 | 0x40000000;
      return 0;
    }
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      set_planned_person_destination(person,&poVar9->x);
    }
    uVar7 = (int)(short)person->goal_x - (int)(short)person->x;
    uVar8 = (int)uVar7 >> 0x1f;
    if ((0x6f < (int)((uVar7 ^ uVar8) - uVar8)) ||
       (uVar7 = (int)(short)person->goal_y - (int)(short)person->y, uVar8 = (int)uVar7 >> 0x1f,
       bVar4 = true, 0x6f < (int)((uVar7 ^ uVar8) - uVar8))) {
      bVar4 = false;
    }
    if (bVar4) {
      person->substate = 3;
      person->flags2 = person->flags2 | 0x40000000;
      return 0;
    }
    break;
  case 3:
    poVar9 = (T_object *)0x0;
    if (((person->target != 0) && (poVar2 = object_by_id[person->target], (poVar2->flags2 & 1) == 0)
        ) && (poVar2->class != 0)) {
      poVar9 = poVar2;
    }
    if (poVar9 == (T_object *)0x0) {
      person->substate = 0;
      person->flags2 = person->flags2 | 0x40000000;
    }
    else {
      if ((person->flags2 & 0x40000000) != 0) {
        person->flags2 = person->flags2 & 0xbfffffff;
        person->assignment = person->assignment & 0xfff7;
        person->speed = 0;
        set_person_animation(person,0x65);
        person->frame = 0;
        person->frame_time = 1;
        person->timer =
             (draw_types[person->draw_type].step + 1) *
             (ushort)vstart_related[(short)person->sprite].frame_count;
      }
      sVar5 = person->timer + -1;
      person->timer = sVar5;
      if (sVar5 < 1) {
        ignite_scenery(poVar9,'\x01',0);
        return 1;
      }
    }
  }
  return 0;
}
