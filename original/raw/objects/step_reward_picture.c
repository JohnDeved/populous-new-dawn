#include "../original.h"

// 004fc570
/* Place the floating picture of a lasting reward and its glow, before it is won */

void step_reward_picture(T_object *object)

{
  char cVar1;
  T_building *building;
  T_object *poVar2;
  ushort uVar3;
  short sVar4;
  int iVar5;
  T_object *object_00;
  uint uVar6;
  undefined4 local_14;
  T_position local_10;
  T_position local_8;

  if (object->substate == 0) {
    uVar6 = 0xffffffff;
    object->substate = 1;
    cVar1 = object->field_0x7a;
    if (cVar1 == '\x02') {
      uVar6 = (uint)*(ushort *)&unit_type_array_building[*(int *)&object->field_0x74].field_0xa;
    }
    else if (cVar1 == '\x06') {
      uVar6 = 0x420;
    }
    else if (cVar1 == '\v') {
      uVar6 = (uint)spell_table[*(int *)&object->field_0x74].reward_sprite;
    }
    if (-1 < (int)uVar6) {
      set_object_model(&object->sprite,0,(ushort)uVar6);
    }
    uVar3 = object->render_flags;
    PART(local_14,0,2) = object->x;
    PART(local_14,2,2) = object->y;
    object->render_flags = uVar3 | 0x8000;
    sVar4 = 800;
    object->render_flags = uVar3 & 0xffef | 0x8000;
    object->render_flags = uVar3 & 0xff6f | 0x8000;
    local_10.x = CONCAT11((char)(PART(local_14,2,2) >> 8),(char)((ushort)local_14 >> 8));
    uVar6 = (local_10.x & 0xfe) * 2 | local_10.x & 0xfe00;
    uVar3 = (&game_state.cells[0].building)[uVar6 * 2] & 0x3ff;
    if (uVar3 != 0) {
      building = (T_building *)object_by_id[uVar3];
      if (((*(byte *)((int)&game_state.cells[0].flags + uVar6 * 4 + 1) & 2) == 0) ||
         (building->model != 0x12)) {
        if (building->class == 9) {
          building_plan_outside_point();
        }
        else {
          building_outside_point(building,(short *)&local_14);
        }
      }
      else {
        sVar4 = building_socket_point(building,'\x01',&local_10);
        local_14 = CONCAT22(local_10.y,local_10.x);
      }
    }
    local_8.height = 0;
    local_8.x = (ushort)local_14;
    local_8.y = PART(local_14,2,2);
    move_object(object,&local_8);
    iVar5 = calc_point_height(object->x,object->y);
    object->height = (short)iVar5;
    object->flags4 = object->flags4 & 0xfffffbff;
    uVar3 = *(ushort *)&object->draw_stage;
    object->height = object->height + sVar4;
    if (uVar3 == 0) {
      object_00 = create_object(6,8,0xff,(T_position *)&object->x);
      if (object_00 == (T_object *)0x0) goto LAB_004fc773;
      set_object_model(&object_00->sprite,0x2b,0x589);
      object_00->flags3 = object_00->flags3 | 0x400;
      object_00->morph = 1;
      add_terrain_light(object_00,4,4,0);
      *(ushort *)&object->draw_stage = object_00->id;
    }
    else {
      object_00 = (T_object *)0x0;
      if (((uVar3 != 0) && (poVar2 = object_by_id[uVar3], (poVar2->flags2 & 1) == 0)) &&
         (poVar2->class != 0)) {
        object_00 = poVar2;
      }
    }
    if (object_00 != (T_object *)0x0) {
      object_00->height = object->height + -0x50;
    }
  }
LAB_004fc773:
  if ((object->flags2 & 4) != 0) {
    object->substate = 0;
    object->flags2 = object->flags2 & 0xfffffffb;
  }
  return;
}
