#include "../original.h"

// 00477d50
/* Move the ground to the fixed arena height table over the last 64 of 128 turns */

byte raise_arena_ground(T_object *object)

{
  T_object *object_00;
  ushort uVar1;
  short sVar2;
  undefined4 in_EAX;
  int iVar3;
  undefined2 extraout_var;
  uint uVar4;
  undefined2 uVar5;
  ushort *puVar6;
  int iVar7;
  char local_1c;
  char cStack_1b;
  byte local_1a;
  byte bStack_19;
  struct __attribute__((packed)) { ushort local_14; ushort local_12; ushort * local_10; int local_c; T_position local_8; char tail[2]; } frame_14;

  uVar5 = (undefined2)((uint)in_EAX >> 0x10);
  camera_shake = 0x10;
  load_level_flags = load_level_flags | 0x40;
  if (*(short *)&object->field_0x72 == 0x80) {
    play_sound(object,0xb0,0);
    frame_14.local_10 = &object->x;
    frame_14.local_c = 0x18;
    uVar1 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
    local_1c = (char)uVar1;
    cStack_1b = (char)(uVar1 >> 8);
    bStack_19 = cStack_1b - 0x16;
    do {
      iVar7 = 0x18;
      local_1a = local_1c - 0x16;
      do {
        frame_14.local_14 = (ushort)local_1a << 8;
        frame_14.local_8.height = 0;
        frame_14.local_12 = (ushort)bStack_19 << 8;
        frame_14.local_8.x = frame_14.local_14;
        frame_14.local_8.y = frame_14.local_12;
        iVar3 = calc_distance_toroidal((short *)&frame_14.local_14,(short *)frame_14.local_10);
        if (iVar3 < 0x1601) {
          for (object_00 = object_by_id
                           [(short)(&game_state.cells[0].first_object)
                                   [((CONCAT11(bStack_19,local_1a) & 0xfe) * 2 |
                                    CONCAT11(bStack_19,local_1a) & 0xfe00) * 2]]; iVar3 = 0,
              object_00 != (T_object *)0x0; object_00 = object_by_id[object_00->cell_next]) {
            if (object_00->class == 2) {
              if ((object_00->flags2 & 0x100000) == 0) {
                empty_unit_function(object_00);
                object_00->state = 3;
                init_object_state(object_00);
              }
              object_00->substate = 1;
              object_00->flags2 = object_00->flags2 | 0x40000000;
            }
            else if (((object_00->class == 5) &&
                     ((unit_type_array_scenery[object_00->model].flags & 0x10) != 0)) &&
                    ((object_00->field_0x90 & 4) == 0)) {
              create_object(7,5,object_00->tribe,&frame_14.local_8);
            }
          }
        }
        uVar5 = (undefined2)((uint)iVar3 >> 0x10);
        if ((level_flags & 4) != 0) {
          reveal_cells(3,CONCAT13(bStack_19,CONCAT12(local_1a,CONCAT11(bStack_19,local_1a))));
          uVar5 = extraout_var;
        }
        local_1a = local_1a + 2;
        iVar7 = iVar7 + -1;
      } while (iVar7 != 0);
      frame_14.local_c = frame_14.local_c + -1;
      bStack_19 = bStack_19 + 2;
    } while (frame_14.local_c != 0);
  }
  if (*(short *)&object->field_0x72 < 0x41) {
    if (*(short *)&object->field_0x72 == 0x40) {
      object->field_0x88 = 1;
    }
    frame_14.local_10 = &object->x;
    uVar1 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
    frame_14.local_c = 0x18;
    puVar6 = &DAT_0059dea6;
    local_1c = (char)uVar1;
    cStack_1b = (char)(uVar1 >> 8);
    bStack_19 = cStack_1b - 0x16;
    do {
      iVar7 = 0x18;
      local_1a = local_1c - 0x16;
      do {
        frame_14.local_14 = (ushort)local_1a << 8;
        frame_14.local_12 = (ushort)bStack_19 << 8;
        iVar3 = calc_distance_toroidal((short *)&frame_14.local_14,(short *)frame_14.local_10);
        if (iVar3 < 0x1601) {
          uVar4 = (CONCAT11(bStack_19,local_1a) & 0xfe) * 2 | CONCAT11(bStack_19,local_1a) & 0xfe00;
          sVar2 = (&game_state.cells[0].height)[uVar4 * 2];
          (&game_state.cells[0].height)[uVar4 * 2] =
               (short)((int)((uint)*puVar6 - (int)sVar2) / (int)*(short *)&object->field_0x72) +
               sVar2;
        }
        puVar6 = puVar6 + -1;
        iVar7 = iVar7 + -1;
        local_1a = local_1a + 2;
      } while (iVar7 != 0);
      frame_14.local_c = frame_14.local_c + -1;
      bStack_19 = bStack_19 + 2;
    } while (frame_14.local_c != 0);
    queue_terrain_update(uVar1,0x10,1);
    notify_terrain_objects(1,uVar1,0x10,0xffffffff);
    uVar5 = 0;
    game_state.start_ground_changed[0] = 0;
    game_state.start_ground_changed[1] = 0;
    game_state.start_ground_changed[2] = 0;
    game_state.start_ground_changed[3] = 0;
  }
  sVar2 = *(short *)&object->field_0x72 + -1;
  *(short *)&object->field_0x72 = sVar2;
  return CONCAT31((int3)(CONCAT22(uVar5,sVar2) >> 8),sVar2 < 1);
}
