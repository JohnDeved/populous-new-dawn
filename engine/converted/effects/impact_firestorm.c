#include "../original.h"

// 00511800
/* A Firestorm fireball lands: sparks, fire or splash, blast wave, burning building */

void impact_firestorm(T_object *object)

{
  ushort x;
  T_building *building;
  int iVar1;
  T_scenery *scenery;
  T_object *poVar2;
  uint uVar3;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  x = object->x;
  frame_8.local_8.y = object->y;
  frame_8.local_8.x = CONCAT11((char)(frame_8.local_8.y >> 8),(char)(x >> 8));
  object->flags4 = object->flags4 & 0xfffffeff;
  uVar3 = (frame_8.local_8.x & 0xfe) * 2 | frame_8.local_8.x & 0xfe00;
  frame_8.local_8.x = x;
  iVar1 = calc_point_height(x,frame_8.local_8.y);
  frame_8.local_8.height = (short)iVar1;
  create_spark_burst(object);
  if ((terrain_categories[(&game_state.cells[0].category)[uVar3 * 4] & 0xf].kind & 2) == 0) {
    *(undefined4 *)creation_args_top = 1;
    *(undefined4 *)&creation_args_top->field_0x4 = 0;
    creation_args_top->unit_ptr = (T_object *)0x20;
    *(undefined4 *)&creation_args_top->field_0xc = 0;
    *(undefined4 *)&creation_args_top->field_0x10 = 0;
    creation_args_top = creation_args_top + 1;
    has_creation_args = 1;
    scenery = (T_scenery *)create_object(5,10,object->tribe,&frame_8.local_8);
    if (scenery != (T_scenery *)0x0) {
      set_fire_lifetime(scenery,0x16);
      scenery->scenery_flags = scenery->scenery_flags | 1;
      move_object((T_object *)scenery,&frame_8.local_8);
      play_sound(scenery,0xb6,0);
    }
  }
  else {
    poVar2 = create_object(7,0x2b,object->tribe,&frame_8.local_8);
    if (poVar2 != (T_object *)0x0) {
      play_sound(poVar2,0x55,0);
      poVar2->flags4 = poVar2->flags4 | 0x400000;
    }
  }
  poVar2 = create_object(7,1,object->tribe,&frame_8.local_8);
  if (poVar2 != (T_object *)0x0) {
    poVar2->field_0x7a = poVar2->field_0x7a | 1;
    *(undefined4 *)&poVar2->field_0x68 = 3;
    *(undefined2 *)&poVar2->field_0x70 = 2;
    *(undefined2 *)&poVar2->field_0x72 = 5;
    *(undefined2 *)&poVar2->draw_stage = 0x62;
    *(undefined2 *)&poVar2->field_0x74 = 0x8c;
    poVar2->field_0x7b = 1;
    poVar2->field_0x7d = 1;
    *(undefined2 *)&poVar2->field_0x76 = 2;
    *(int *)&poVar2->field_0x6c = (int)*(short *)&poVar2->field_0x72 << 8;
  }
  building = (T_building *)object_by_id[(&game_state.cells[0].building)[uVar3 * 2] & 0x3ff];
  if ((building != (T_building *)0x0) && (building->class == 2)) {
    ignite_building(building,object->tribe);
  }
  return;
}
