#include "../original.h"

// 00408840
/* Start the burn timer, create flames at the fire points and panic people there. */

void start_building_fire(T_building *building)

{
  sbyte sVar1;
  byte bVar2;
  T_object *object;
  uint uVar3;
  int iVar4;
  T_scenery *scenery;
  uint uVar5;
  int iVar6;
  byte *pbVar7;
  undefined2 local_16;
  struct __attribute__((packed)) { T_position local_10; char gap_8[2]; short local_8; short local_6; char tail[4]; } frame_10;

  building->building_flags = building->building_flags & 0xfffd;
  *(byte *)&building->render_flags = (byte)building->render_flags | 0x20;
  iVar6 = 0;
  building->tilt = 0;
  building->phase_timer = 0x7f;
  building->roll = 0;
  sVar1 = objs0_mem[(short)building->sprite].shapes
          [(short)((int)((int)(short)building->angle +
                        ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
  frame_10.local_8 = building->anchor_x + (ushort)shapes[sVar1].origin_x * -0x100;
  pbVar7 = shapes[sVar1].fire_points;
  frame_10.local_6 = building->anchor_y + (ushort)shapes[sVar1].origin_y * -0x100;
  do {
    bVar2 = pbVar7[1];
    if (((*pbVar7 != 0) || (bVar2 != 0)) || (pbVar7[2] != 0)) {
      frame_10.local_10.x = (ushort)*pbVar7 * 0x20 + frame_10.local_8;
      frame_10.local_10.y = (ushort)pbVar7[2] * 0x20 + frame_10.local_6;
      iVar4 = calc_point_height(frame_10.local_10.x,frame_10.local_10.y);
      frame_10.local_10.height = (short)iVar4;
      *(uint *)creation_args_top = (uint)(iVar6 == 0);
      *(undefined4 *)&creation_args_top->field_0x4 = 0;
      creation_args_top->unit_ptr = (T_object *)(bVar2 + 1);
      *(undefined4 *)&creation_args_top->field_0xc = 1;
      *(undefined4 *)&creation_args_top->field_0x10 = 0;
      creation_args_top = creation_args_top + 1;
      has_creation_args = 1;
      scenery = (T_scenery *)create_object(5,10,building->tribe,&frame_10.local_10);
      if (scenery != (T_scenery *)0x0) {
        building->flags4 = building->flags4 | 0x10;
        bVar2 = scenery->scenery_flags;
        scenery->scenery_flags = bVar2 | 1;
        scenery->scenery_flags = bVar2 | 5;
        set_fire_lifetime(scenery,0x87);
        local_16 = CONCAT11((char)(frame_10.local_10.y >> 8),(char)(frame_10.local_10.x >> 8));
        for (object = object_by_id
                      [(short)(&game_state.cells[0].first_object)
                              [((local_16 & 0xfe) * 2 | local_16 & 0xfe00) * 2]];
            object != (T_object *)0x0; object = object_by_id[object->cell_next]) {
          if (((object->class == 1) && (object->tribe == building->tribe)) &&
             ((person_types[object->model].flags & 0x100) == 0)) {
            if ((object->flags2 & 0x100000) == 0) {
              object->field_0x7d = object->state;
              empty_unit_function(object);
              object->state = 0x1a;
              init_object_state(object);
            }
            uVar5 = game_state.random * 0x24a1 + 0x24df;
            uVar3 = uVar5 >> 0xd;
            game_state.random = uVar3 | uVar5 * 0x80000;
            object->field_0xa4 = ((byte)uVar3 & 7) + 8;
          }
        }
      }
    }
    pbVar7 = pbVar7 + 3;
    iVar6 = iVar6 + 1;
  } while (iVar6 < 6);
  return;
}
