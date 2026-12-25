#include "../original.h"

// 00500a30
/* Set up a class 10 object by model: formation, info panel, debris, fight, body, guard post, guard
   and wood helpers, sinking building */

void init_internal_object(T_object *object)

{
  byte *pbVar1;
  ushort *pos;
  undefined2 uVar2;
  ushort uVar3;
  undefined4 uVar4;
  uint uVar5;
  uint uVar6;
  T_creation_args *pcVar7;
  int iVar8;
  int iVar9;
  undefined4 *puVar10;
  undefined4 *puVar11;

  switch(object->model) {
  case 1:
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 1;
      init_object_state(object);
    }
    object->next_in_list = game_state.tribes[object->tribe].formations;
    game_state.tribes[object->tribe].formations = object;
    uVar6 = game_state.random * 0x24a1 + 0x24df;
    uVar5 = uVar6 >> 0xd;
    game_state.random = uVar5 | uVar6 * 0x80000;
    object->motion_timer = ((ushort)uVar5 & 0x1f) + 0x20;
    return;
  case 2:
    remove_object(object);
    return;
  case 3:
    insert_object_in_cell(object,&object->x);
    set_object_model(&object->sprite,9,0);
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 3;
      init_object_state(object);
    }
    if ((object->flags2 & 0x400) == 0) {
      pcVar7 = (T_creation_args *)0x0;
    }
    else {
      object->flags2 = object->flags2 & 0xfffffbff;
      creation_args_top = creation_args_top + -1;
      pcVar7 = creation_args_top;
    }
    if (pcVar7 != (T_creation_args *)0x0) {
      *(short *)&object->field_0x68 = (short)*(undefined4 *)pcVar7;
      return;
    }
    break;
  case 4:
    remove_object(object);
    return;
  case 5:
    iVar9 = 1;
    insert_object_in_cell(object,&object->x);
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 5;
      init_object_state(object);
    }
    if ((object->flags2 & 0x400) == 0) {
      pcVar7 = (T_creation_args *)0x0;
    }
    else {
      object->flags2 = object->flags2 & 0xfffffbff;
      creation_args_top = creation_args_top + -1;
      pcVar7 = creation_args_top;
    }
    if (pcVar7 != (T_creation_args *)0x0) {
      iVar9 = *(int *)pcVar7;
    }
    set_person_animation((T_person *)object,person_animation_rows[iVar9]);
    pbVar1 = (byte *)((int)&object->render_flags + 1);
    *pbVar1 = *pbVar1 | 0x20;
    return;
  case 6:
    remove_object(object);
    return;
  case 7:
    init_building_debris((T_building *)object);
    return;
  case 8:
    init_fight(object);
    return;
  case 10:
    init_guard_helper((T_person *)object);
    return;
  case 0xb:
    remove_object(object);
    return;
  case 0xc:
    init_body(object);
    return;
  case 0xe:
    remove_object(object);
    return;
  case 0xf:
    remove_object(object);
    return;
  case 0x10:
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 0xf;
      init_object_state(object);
    }
    pos = &object->x;
    *pos = (*pos & 0xfe00) + 0x100;
    object->y = (object->y & 0xfe00) + 0x100;
    insert_object_in_cell(object,pos);
    set_object_model(&object->sprite,2,7);
    add_terrain_light(object,3,4,0);
    *(byte *)&object->render_flags = (byte)object->render_flags | 0x80;
    *(undefined2 *)&object->field_0x70 = 0;
    guard_post_count = guard_post_count + 1;
    evict_guard_posts(object);
    return;
  case 0x11:
    remove_object(object);
    return;
  case 0x12:
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 0x11;
      init_object_state(object);
    }
    plan_timber_deliveries((T_person *)object);
    return;
  case 0x13:
    if ((object->flags2 & 0x400) == 0) {
      pcVar7 = (T_creation_args *)0x0;
    }
    else {
      object->flags2 = object->flags2 & 0xfffffbff;
      creation_args_top = creation_args_top + -1;
      pcVar7 = creation_args_top;
    }
    if (pcVar7 != (T_creation_args *)0x0) {
      iVar9 = *(int *)pcVar7;
      object->angle = *(ushort *)(iVar9 + 0x26);
      uVar4 = *(undefined4 *)(iVar9 + 0x33);
      object->sprite = (short)uVar4;
      object->render_flags = (short)((uint)uVar4 >> 0x10);
      uVar4 = *(undefined4 *)(iVar9 + 0x37);
      object->frame_time = (short)uVar4;
      object->frame = (char)((uint)uVar4 >> 0x10);
      object->draw_type = (char)((uint)uVar4 >> 0x18);
      uVar2 = *(undefined2 *)(iVar9 + 0x3b);
      object->morph = (char)uVar2;
      object->palette = (char)((ushort)uVar2 >> 8);
      puVar10 = (undefined4 *)(iVar9 + 0x68);
      puVar11 = (undefined4 *)&object->field_0x68;
      for (iVar8 = 0x12; iVar8 != 0; iVar8 = iVar8 + -1) {
        *puVar11 = *puVar10;
        puVar10 = puVar10 + 1;
        puVar11 = puVar11 + 1;
      }
      uVar3 = object->render_flags;
      object->flags3 = object->flags3 | 0x200000;
      object->render_flags = uVar3 & 0xffdf;
      object->substate = 0;
      object->field_0xa7 = 0x50;
      object->render_flags = uVar3 & 0xff5f;
      guard_post_smoke_interval = 2;
      insert_object_in_cell(object,&object->x);
      change_object_state(object,0x12);
      return;
    }
    remove_object(object);
  }
  return;
}
