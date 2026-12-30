#include "../original.h"

// 004d2740
/* Leave the previous person state and set up the new one: speed, timer, pose, flags. */

void init_person_state(T_person *object)

{
  uint *puVar1;
  uint *puVar2;
  byte bVar3;
  sbyte sVar4;
  short sVar5;
  ulonglong uVar6;
  short sVar7;
  ushort uVar8;
  T_object *poVar9;
  int iVar10;
  uint uVar11;
  uint uVar12;
  T_person *location;

  object->idle_turns = 0;
  bVar3 = object->previous_state;
  if (bVar3 == 0xe) {
    uVar12 = game_state.tribes[object->tribe].commanded_count;
    if (uVar12 != 0) {
      game_state.tribes[object->tribe].commanded_count = uVar12 - 1;
    }
    select_person_and_crew(object,'\0',0);
  }
  else if (bVar3 == 0x13) {
    object->idle_turns = 0;
  }
  else if (bVar3 == 0x18) {
    object->flags2 = object->flags2 & 0xffffbfff;
    object->work_target = 0;
  }
  if ((object->state != object->previous_state) &&
     ((person_state_types[object->previous_state].flags & 0x100) != 0)) {
    object->flags3 = object->flags3 | 0x800;
  }
  if ((object->flags3 & 0x20) != 0) {
    leave_queue_if_reordered(object);
  }
  object->flags2 = object->flags2 & 0xfcdefddd;
  object->render_flags = object->render_flags & 0xfeff;
  if (object->model == 7) {
    object->flags4 = object->flags4 | 0x100;
    object->disguise = object->disguise | 4;
  }
  puVar1 = &object->flags4;
  if (object->model == 8) {
    *puVar1 = *puVar1 & 0xffff7fff;
  }
  else {
    *puVar1 = *puVar1 & 0xffff7f7f;
  }
  *puVar1 = *puVar1 & 0xfffffff7;
  object->assignment = object->assignment & 0xf51f;
  uVar12 = *(uint *)&person_state_types[object->state].flags;
  if ((uVar12 & 0x10) == 0) {
    clear_fight_fields(object);
  }
  *puVar1 = *puVar1 & 0xfffefff8;
  give_up_resting_slot(object);
  uVar11 = object->flags2;
  sVar5 = object->speed;
  object->flags2 = uVar11 & 0xffff7fff;
  object->flags2 = uVar11 & 0xfffb7fff;
  if ((uVar12 & 0x200) == 0) {
    uVar12 = (int)movement_types[object->physics].speed >> 2;
    if (uVar12 == 0) {
      uVar12 = 1;
    }
    uVar11 = game_state.random * 0x24a1 + 0x24df;
    game_state.random = uVar11 >> 0xd | uVar11 * 0x80000;
    sVar7 = (short)((int)movement_types[object->physics].speed + game_state.random % uVar12);
    object->speed = sVar7;
    if ((object->flags3 & 0x80000) != 0) {
      object->speed = sVar7 * 2;
    }
  }
  uVar12 = object->flags2;
  object->flags2 = uVar12 | 0x40000000;
  object->substate = 0;
  object->timer = 0;
  switch(object->state) {
  case 1:
    uVar12 = game_state.random * 0x24a1 + 0x24df;
    uVar12 = uVar12 >> 0xd | uVar12 * 0x80000;
    game_state.random = uVar12;
    object->speed = 0;
    object->timer = (short)((ulonglong)uVar12 % 0x32) + 0x32;
    break;
  case 2:
    init_deadly_water_state(object);
    object->speed = 0;
    set_person_animation(object,person_animation_rows[object->model + 0xea]);
    play_sound(object,0x11,0);
    create_object(7,0x41,object->tribe,(T_position *)&object->x);
    object->flags2 = object->flags2 | 0x100000;
    break;
  case 3:
    enter_dying_state(object);
    break;
  case 4:
    uVar11 = game_state.random * 0x24a1 + 0x24df;
    uVar12 = uVar11 >> 0xd;
    game_state.random = uVar12 | uVar11 * 0x80000;
    object->timer = ((ushort)uVar12 & 0x3f) + 0x20;
    uVar12 = game_state.random * 0x24a1 + 0x24df;
    uVar11 = uVar12 >> 0xd;
    game_state.random = uVar11 | uVar12 * 0x80000;
    release_route((T_object *)object);
    uVar12 = object->flags2;
    object->flags2 = uVar12 | 0x80;
    object->flags2 = uVar12 | 0x1080;
    object->turn_to_x = (ushort)uVar11 & 0x7ff;
    break;
  case 5:
    cancel_obstacle_steering((T_object *)object);
    object->target = 0;
    object->timer = 0x80;
    break;
  case 6:
    cancel_obstacle_steering((T_object *)object);
    object->timer = 0x80;
    break;
  case 7:
    object->timer = 0x32;
    cancel_obstacle_steering((T_object *)object);
    set_planned_person_destination(object,&DAT_008928ef);
    break;
  case 8:
    object->substate = 0;
    object->target = 0;
    object->flags2 = uVar12 | 0x40000000;
    break;
  case 9:
    object->target = 0;
    break;
  case 10:
    start_person_orders(object);
    break;
  case 0xb:
    *(byte *)&object->assignment = (byte)object->assignment | 0x10;
    object->speed = 0;
    object->animation_mode = 1;
    object->flags2 = uVar12 | 0x41000000;
    break;
  case 0xc:
    *(byte *)&object->assignment = (byte)object->assignment | 0x10;
    object->speed = 0;
    object->animation_mode = 1;
    object->flags2 = uVar12 | 0x41000000;
    break;
  case 0xd:
    move_point_out_of_building(object,&object->anchor_x);
    start_random_walk(object);
    break;
  case 0xe:
    puVar2 = &game_state.tribes[object->tribe].commanded_count;
    *puVar2 = *puVar2 + 1;
    bVar3 = object->selection_flags;
    object->assignment = object->assignment & 0xfffb;
    *puVar1 = *puVar1 & 0xfffbffff;
    object->speed = 0;
    object->selection_flags = bVar3 | 1;
    object->flags3 = object->flags3 & 0xfffffffe;
    object->flags2 = object->flags2 | 0x1000000;
    object->selection_flags = bVar3 | 0x81;
    face_tribe_camera(object);
    set_order_phase(object,1);
    break;
  case 0xf:
    uVar12 = game_state.random * 0x24a1 + 0x24df;
    game_state.random = uVar12 >> 0xd | uVar12 * 0x80000;
    uVar6 = (ulonglong)game_state.random;
    object->speed = 0;
    object->timer = (short)(uVar6 % 0x32) + 0x32;
    take_wood(object_by_id[(short)object->target],-1,-1);
    break;
  case 0x10:
    init_wild_at_shore(object);
    break;
  case 0x11:
    initialize_walk_to_rest(object);
    break;
  case 0x13:
    initialize_resting_person(object);
    break;
  case 0x15:
    *(byte *)&object->assignment = (byte)object->assignment | 1;
    object->speed = 0;
    sVar7 = start_sitting_animation(object);
    object->timer = sVar7;
    set_person_occupancy(object,'\0');
    release_route((T_object *)object);
    if ((object->model == 4) &&
       (poVar9 = building_at_person((T_object *)object,'\x04'), poVar9 != (T_object *)0x0)) {
      initialize_preacher_order(object);
    }
    break;
  case 0x16:
    object->speed = 0;
    clear_horizontal_velocity(&object->push_x);
    clear_downward_velocity(&object->push_x);
    if ((object->vehicle == 0) &&
       (poVar9 = building_at_person((T_object *)object,'\0'), poVar9 == (T_object *)0x0)) {
      set_person_animation(object,0x6d);
      object->timer = 10;
    }
    else {
      set_person_animation_row(object,(object->cargo == 0) - 1U & 4);
      object->timer = 10;
    }
    break;
  case 0x17:
    start_listening(object);
    break;
  case 0x18:
    leave_vehicle(object,'\x01');
    uVar12 = *puVar1;
    object->speed = 0;
    *puVar1 = uVar12 | 0x400;
    *puVar1 = uVar12 | 0x480;
    select_person_and_crew(object,'\0',0);
    object->flags2 = object->flags2 | 0x4000;
    uVar11 = game_state.random * 0x24a1 + 0x24df;
    uVar12 = uVar11 >> 0xd;
    game_state.random = uVar12 | uVar11 * 0x80000;
    object->substate = (byte)uVar12 & 7;
    break;
  case 0x19:
    enter_fight_state((T_object *)object);
    break;
  case 0x1a:
    set_person_animation(object,person_animation_rows[object->model + 0xe1]);
    *puVar1 = *puVar1 | 0x80;
    object->speed = 0x6e;
    select_person_and_crew(object,'\0',0);
    object->timer = 0x40;
    uVar12 = game_state.random * 0x24a1 + 0x24df;
    uVar11 = uVar12 >> 0xd;
    game_state.random = uVar11 | uVar12 * 0x80000;
    release_route((T_object *)object);
    uVar12 = object->flags2;
    object->flags2 = uVar12 | 0x80;
    object->flags2 = uVar12 | 0x1080;
    object->turn_to_x = (ushort)uVar11 & 0x7ff;
    break;
  case 0x1b:
    init_deadly_water_state(object);
    object->speed = 0;
    set_person_animation(object,person_animation_rows[object->model + 0xea]);
    object->flags2 = object->flags2 | 0x100000;
    break;
  case 0x1c:
    object->substate = 0;
    object->disguise = 0;
    object->flags2 = uVar12 | 0x40000000;
    object->orders[6] = (ushort)angel_turns;
    break;
  case 0x1d:
    initialize_ground_combat((T_object *)object);
    break;
  case 0x1e:
    *(byte *)&object->assignment = (byte)object->assignment | 1;
    object->speed = 0;
    release_route((T_object *)object);
    break;
  case 0x1f:
    init_burning_panic(object);
    break;
  case 0x20:
    uVar11 = game_state.random * 0x24a1 + 0x24df;
    uVar12 = uVar11 >> 0xd;
    game_state.random = uVar12 | uVar11 * 0x80000;
    uVar8 = ((ushort)uVar12 & 7) + 4;
    object->timer = uVar8;
    iVar10 = (-(uint)((uVar8 & 1) == 0) & 0xfeac) + 0xaa;
    set_heading_now(object,CONCAT22((short)((uint)iVar10 >> 0x10),(short)iVar10 + object->angle) &
                           0xffff07ff);
    object->speed = 0;
    set_idle_pose(object);
    break;
  case 0x21:
    initialize_route_recovery(object);
    break;
  case 0x22:
    object->speed = 0;
    set_person_animation_row(object,(object->cargo == 0) - 1U & 4);
    uVar12 = game_state.random * 0x24a1 + 0x24df;
    game_state.random = uVar12 >> 0xd | uVar12 * 0x80000;
    object->timer = (short)((ulonglong)game_state.random % 100) + 100;
    break;
  case 0x23:
    object->timer = 0x18;
    object->speed = 0;
    set_person_animation_row(object,(object->cargo == 0) - 1U & 4);
    face_player_camera((T_object *)object);
    break;
  case 0x25:
    *puVar1 = *puVar1 | 0x80;
    select_person_and_crew(object,'\0',0);
    uVar12 = object->flags2;
    *puVar1 = *puVar1 | 0x2000;
    object->flags2 = uVar12 | 0x4000;
    if ((uVar12 & 0x20000) != 0) {
      remove_object_from_cell((T_object *)object);
    }
    object->substate = 0;
    object->flags2 = object->flags2 | 0x40000000;
    break;
  case 0x26:
    if ((uVar12 & 0x800000) != 0) {
      location = object;
      iVar10 = cell_at_point(&object->x);
      leave_building_slot(object_by_id[*(ushort *)(iVar10 + 8) & 0x3ff],(int)location);
    }
    object->substate = 0;
    uVar12 = object->flags2 & 0xffffffef;
    object->flags2 = uVar12;
    object->flags2 = uVar12 | 0x40000000;
    break;
  case 0x27:
    initialize_special_battle(object);
    break;
  case 0x28:
    init_seized_by_angel(object);
    break;
  case 0x29:
    if (object->model != 7) {
      *puVar1 = *puVar1 | 0x80;
      select_person_and_crew(object,'\0',0);
    }
    object->substate = 0;
    object->flags2 = object->flags2 | 0x40000000;
    step_celebration(object);
    break;
  case 0x2a:
    init_imprisoned_shaman(object);
    break;
  case 0x2b:
    object->substate = 0;
    object->flags2 = uVar12 | 0x40000000;
    break;
  case 0x2c:
    object->speed = 0;
    object->flags2 = uVar12 | 0x40100000;
  case 0x24:
    object->substate = 0;
  }
  if ((object->render_flags & 0x100) == 0) {
    refresh_person_animation(object);
  }
  if ((((sVar5 == 0) && (object->model == 6)) && (object->vehicle != 0)) &&
     (object->order_state == 0x15)) {
    object->speed = 0;
  }
  sVar4 = object->tribe;
  if (sVar4 != -1) {
    uVar12 = game_state.tribes[sVar4].flags2;
    if (((uVar12 & 0x40) != 0) && ((person_state_types[object->state].flags & 0x2000) == 0)) {
      game_state.tribes[sVar4].flags2 = uVar12 | 0x400;
    }
  }
  return;
}
