#include "../original.h"

// 004df670
/* State 38 */

byte step_walk_and_cast(T_person *person)

{
  short *psVar1;
  ushort uVar2;
  undefined2 uVar3;
  undefined2 uVar4;
  char cVar5;
  byte bVar6;
  undefined3 extraout_var;
  undefined3 extraout_var_00;
  int iVar7;
  undefined3 extraout_var_01;
  uint uVar8;
  undefined2 local_a;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  uVar8 = (uint)person->animation_mode;
  PART(frame_8.local_8.x,0,1) = (person->animation_mode & 0x80) != 0;
  if ((bool)(undefined1)frame_8.local_8.x) {
    uVar8 = uVar8 - 0x80;
  }
  frame_8.local_8.y = 0;
  PART(frame_8.local_8.x,1,1) = 0;
  bVar6 = person->substate;
  if (bVar6 == 0) {
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      draw_walk_speed(person);
      set_person_animation_row(person,(-(uint)(person->cargo == 0) & 0xfffffffc) + 5);
      if (person->vehicle == 0) {
        set_direct_person_destination(person,(uint *)&person->goal_x);
      }
      else {
        person->flags2 = person->flags2 | 0x2000000;
        set_planned_person_destination(person,&person->goal_x);
        person->flags2 = person->flags2 & 0xf7ffffff;
      }
    }
    if ((person->counter & 3) != 0) {
      return 0;
    }
    iVar7 = spell_target_allowed(person->tribe,0,uVar8,&person->goal_x,0);
    if (iVar7 < 1) {
      return 0;
    }
    if (CONCAT22(frame_8.local_8.y,CONCAT11(PART(frame_8.local_8.x,1,1),(undefined1)frame_8.local_8.x)) != 0) {
      person->substate = 2;
      person->flags2 = person->flags2 | 0x40000000;
      return 0;
    }
    person->substate = 1;
    person->flags2 = person->flags2 | 0x40000000;
    return 0;
  }
  if (bVar6 != 1) {
    if (bVar6 != 2) {
      return 0;
    }
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      cVar5 = spell_payment_type(uVar8,(int)person->tribe);
      if (((uint)(byte)cVar5 != 0) &&
         (bVar6 = get_spell_stock((int)person->tribe,uVar8), (uint)(byte)bVar6 != 0))
      {
        PART(local_a,1,1) = (byte)(person->goal_y >> 8) & 0xfe;
        frame_8.local_8.x = ((person->goal_x >> 8 & 0xfe) + 1) * 0x100;
        frame_8.local_8.y = (PART(local_a,1,1) + 1) * 0x100;
        iVar7 = calc_point_height(frame_8.local_8.x,frame_8.local_8.y);
        frame_8.local_8.height = (short)iVar7;
        local_a = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8)) & 0xfefe;
        game_state.tribes[person->tribe].cast_cell = local_a;
        *(undefined4 *)creation_args_top = 0;
        *(undefined4 *)&creation_args_top->field_0x4 = 0;
        creation_args_top->unit_ptr = (T_object *)0x0;
        *(undefined4 *)&creation_args_top->field_0xc = 0;
        *(undefined4 *)&creation_args_top->field_0x10 = 0;
        creation_args_top = creation_args_top + 1;
        has_creation_args = 1;
        create_object(0xb,(byte)uVar8,person->tribe,&frame_8.local_8);
        bVar6 = get_spell_stock((int)person->tribe,uVar8);
        if ((uint)(byte)bVar6 != 0) {
          set_spell_stock((int)person->tribe,uVar8,(uint)(byte)bVar6 + -1);
          use_gift_count((int)person->tribe,uVar8);
        }
      }
      person->timer = 8;
    }
    psVar1 = &person->timer;
    *psVar1 = *psVar1 + -1;
    if (*psVar1 != 0) {
      return 0;
    }
    person->substate = 1;
    person->flags2 = person->flags2 | 0x40000000;
    return 0;
  }
  if ((person->flags2 & 0x40000000) == 0) goto LAB_004df8cb;
  person->flags2 = person->flags2 & 0xbfffffff;
  if (person->orders[person->order_cursor] != 0) {
    person->timer = 8;
    person->speed = 0;
    set_person_animation_row(person,(person->cargo == 0) - 1U & 4);
    goto LAB_004df8cb;
  }
  person->timer = 2;
  uVar3 = person->x;
  uVar4 = person->y;
  PART(frame_8.local_8.x,0,1) = (undefined1)uVar3;
  PART(frame_8.local_8.x,1,1) = (undefined1)((ushort)uVar3 >> 8);
  frame_8.local_8.y = uVar4;
  iVar7 = cell_at_point(&frame_8.local_8);
  if ((*(byte *)(iVar7 + 1) & 2) != 0) {
    building_outside_point
              ((T_building *)object_by_id[*(ushort *)(iVar7 + 8) & 0x3ff],(short *)&frame_8.local_8);
  }
  set_person_anchor(person,&frame_8.local_8.x);
  if (((byte)game_state.game_flags & 2) == 0) {
    bVar6 = person->model;
LAB_004df855:
    bVar6 = person_types[bVar6].default_state;
  }
  else {
    bVar6 = person->model;
    if (bVar6 != 7) goto LAB_004df855;
    bVar6 = 0x27;
  }
  if ((person->flags2 & 0x100000) == 0) {
    person->previous_state = person->state;
    empty_unit_function(person);
    person->state = bVar6;
    init_object_state((T_object *)person);
  }
  person->speed = 0;
  set_person_animation_row(person,(person->cargo == 0) - 1U & 4);
  set_direct_person_destination(person,(uint *)&person->x);
  uVar2 = person->heading;
  release_route((T_object *)person);
  person->turn_to_x = uVar2;
  uVar8 = person->flags2;
  person->flags2 = uVar8 | 0x80;
  person->flags2 = uVar8 | 0x1080;
LAB_004df8cb:
  psVar1 = &person->timer;
  *psVar1 = *psVar1 + -1;
  if (*psVar1 != 0) {
    return 0;
  }
  if (((byte)game_state.game_flags & 2) != 0) {
    if (person->model == 7) {
      return 0x27;
    }
    return person_types[person->model].default_state;
  }
  return person_types[person->model].default_state;
}
