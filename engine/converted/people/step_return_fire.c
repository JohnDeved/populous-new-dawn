#include "../original.h"

// 004df220
/* WARNING: Removing unreachable block (ram,0x004df2a2) */
/* WARNING: Removing unreachable block (ram,0x004df2ac) */
/* Person state 36: turn to the shooter and fire a volley back */

byte step_return_fire(T_person *person)

{
  byte *pbVar1;
  byte bVar2;
  T_object *poVar3;
  bool bVar4;
  bool bVar5;
  ushort uVar6;
  short sVar7;
  uint uVar8;
  uint uVar9;
  byte bVar10;
  T_object *object;

  bVar10 = 0;
  object = (T_object *)0x0;
  bVar5 = false;
  if (((person->target != 0) && (poVar3 = object_by_id[person->target], (poVar3->flags2 & 1) == 0))
     && (poVar3->class != 0)) {
    object = poVar3;
  }
  if (object != (T_object *)0x0) {
    bVar2 = person->substate;
    if (bVar2 == 0) {
      pbVar1 = (byte *)((int)&person->assignment + 1);
      *pbVar1 = *pbVar1 | 2;
      person->flags2 = person->flags2 | 0x80;
      uVar9 = (uint)(ushort)(object->x - person->x);
      uVar8 = (uint)(ushort)(object->y - person->y);
      if (0x7fff < uVar9) {
        uVar9 = uVar9 - 0x10000;
      }
      if (0x7fff < uVar8) {
        uVar8 = uVar8 - 0x10000;
      }
      uVar6 = calc_angle(uVar9,-uVar8);
      uVar6 = uVar6 & 0x7ff;
      uVar9 = person->flags2;
      if ((uVar9 & 0x80) != 0) {
        person->turn_to_x = uVar6;
      }
      person->heading = uVar6;
      if ((uVar9 & 0x8000) != 0) {
        uVar6 = uVar6 + 0x400 & 0x7ff;
      }
      person->angle = uVar6;
      person->substate = 1;
      person->flags2 = uVar9 | 0x40000000;
      goto LAB_004df3ea;
    }
    if (bVar2 == 1) {
      sVar7 = 0xf;
      if (((person->flags2 & 0x80000) != 0) && (sVar7 = 0xc, (person->flags4 & 0x400) == 0)) {
        sVar7 = 2;
        person->flags2 = person->flags2 & 0xffff7fff;
      }
      set_person_animation(person,person_animation_rows[(uint)person->model + sVar7 * 9]);
      bVar4 = true;
      person->frame_time = 1;
      person->frame = 0;
      person->timer =
           (draw_types[person->draw_type].step + 1) *
           (ushort)animation_directions[(short)person->sprite].frame_count;
      if ((person->vehicle == 0) || ((person->flags4 & 0x2000000) == 0)) {
        bVar4 = false;
      }
      if (bVar4) {
        person->speed = person->speed / 2;
      }
      else {
        person->speed = 0;
      }
      launch_firewarrior_volley(person,object,0);
      person->substate = 2;
      person->flags2 = person->flags2 | 0x40000000;
      goto LAB_004df3ea;
    }
    if (bVar2 != 2) goto LAB_004df3ea;
    sVar7 = person->timer + -1;
    person->timer = sVar7;
    if (0 < sVar7) goto LAB_004df3ea;
  }
  bVar5 = true;
LAB_004df3ea:
  if (bVar5) {
    if (((byte)game_state.game_flags & 2) != 0) {
      if (person->model == 7) {
        return 0x27;
      }
      return person_types[person->model].default_state;
    }
    bVar10 = person_types[person->model].default_state;
  }
  return bVar10;
}
