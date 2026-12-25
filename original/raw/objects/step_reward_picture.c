#include "../original.h"

// 004fc570
/* Place the floating picture of a lasting reward and its glow, before it is won */

void step_reward_picture(T_object *object)

{
  char kind;
  T_building *building;
  T_object *candidate;
  ushort uVar3;
  short extra_height;
  int ground;
  T_object *glow;
  uint uVar6;
  undefined4 point;
  T_position cell;
  T_position place;

  if (object->substate == 0) {
    uVar6 = 0xffffffff;
    object->substate = 1;
    kind = object->field_0x7a;
    if (kind == '\x02') {
      uVar6 = (uint)*(ushort *)&unit_type_array_building[*(int *)&object->field_0x74].field_0xa;
    }
    else if (kind == '\x06') {
      uVar6 = 0x420;
    }
    else if (kind == '\v') {
      uVar6 = (uint)spell_table[*(int *)&object->field_0x74].reward_sprite;
    }
    if (-1 < (int)uVar6) {
      set_object_model(&object->sprite,0,(ushort)uVar6);
    }
    uVar3 = object->render_flags;
    PART(point,0,2) = object->x;
    PART(point,2,2) = object->y;
    object->render_flags = uVar3 | 0x8000;
    extra_height = 800;
    object->render_flags = uVar3 & 0xffef | 0x8000;
    object->render_flags = uVar3 & 0xff6f | 0x8000;
    cell.x = CONCAT11((char)(PART(point,2,2) >> 8),(char)((ushort)point >> 8));
    uVar6 = (cell.x & 0xfe) * 2 | cell.x & 0xfe00;
    uVar3 = (&game_state.cells[0].building)[uVar6 * 2] & 0x3ff;
    if (uVar3 != 0) {
      building = (T_building *)object_by_id[uVar3];
      if (((*(byte *)((int)&game_state.cells[0].flags + uVar6 * 4 + 1) & 2) == 0) ||
         (building->model != 0x12)) {
        if (building->class == 9) {
          building_plan_outside_point(building,(short *)&point);
        }
        else {
          building_outside_point(building,(short *)&point);
        }
      }
      else {
        extra_height = building_socket_point(building,'\x01',&cell);
        point = CONCAT22(cell.y,cell.x);
      }
    }
    place.height = 0;
    place.x = (ushort)point;
    place.y = PART(point,2,2);
    move_object(object,&place);
    ground = calc_point_height(object->x,object->y);
    object->height = (short)ground;
    object->flags4 = object->flags4 & 0xfffffbff;
    uVar3 = *(ushort *)&object->draw_stage;
    object->height = object->height + extra_height;
    if (uVar3 == 0) {
      glow = create_object(6,8,0xff,(T_position *)&object->x);
      if (glow == (T_object *)0x0) goto LAB_004fc773;
      set_object_model(&glow->sprite,0x2b,0x589);
      glow->flags3 = glow->flags3 | 0x400;
      glow->morph = 1;
      add_terrain_light(glow,4,4,0);
      *(ushort *)&object->draw_stage = glow->id;
    }
    else {
      glow = (T_object *)0x0;
      if (((uVar3 != 0) && (candidate = object_by_id[uVar3], (candidate->flags2 & 1) == 0)) &&
         (candidate->class != 0)) {
        glow = candidate;
      }
    }
    if (glow != (T_object *)0x0) {
      glow->height = object->height + -0x50;
    }
  }
LAB_004fc773:
  if ((object->flags2 & 4) != 0) {
    object->substate = 0;
    object->flags2 = object->flags2 & 0xfffffffb;
  }
  return;
}
