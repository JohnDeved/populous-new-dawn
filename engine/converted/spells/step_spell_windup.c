#include "../original.h"

// 004c1d10
/* Whole life of a cast spell: wait 6 turns, fire the shot, wait for it, check for Shield, create
   the effects */

void step_spell_windup(T_object *object)

{
  byte tribe_index;
  char cVar1;
  T_person *object_00;
  uint uVar2;
  bool bVar3;
  bool bVar4;
  ushort uVar5;
  short sVar6;
  uint uVar7;
  undefined4 *puVar8;
  ushort *puVar9;
  uint uVar10;
  int iVar11;
  T_object *poVar12;
  T_object *poVar13;
  undefined2 local_22;
  T_object *local_1c;
  struct __attribute__((packed)) { T_position local_18; char gap_10[2]; undefined4 local_10; undefined2 local_c; char gap_8[2]; T_position local_8; char tail[2]; } frame_18;

  tribe_index = object->tribe;
  bVar4 = false;
  object_00 = game_state.tribes[(char)tribe_index].shaman;
  if ((object_00 != (T_person *)0x0) || ((game_state.tribes[(char)tribe_index].flags & 0x80000) != 0))
  {
    uVar7 = (uint)object->model;
    if (*(ushort *)&object->field_0x6a != 0) {
      poVar13 = object_by_id[*(ushort *)&object->field_0x6a];
      poVar12 = (T_object *)0x0;
      if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
        poVar12 = poVar13;
      }
      if (poVar12 == (T_object *)0x0) {
        *(undefined2 *)&object->field_0x6a = 0;
      }
    }
    if ((spell_table[uVar7].flags2 & 0x40) != 0) {
      poVar13 = (T_object *)0x0;
      if (((*(ushort *)&object->field_0x6a != 0) &&
          (poVar12 = object_by_id[*(ushort *)&object->field_0x6a], (poVar12->flags2 & 1) == 0)) &&
         (poVar12->class != 0)) {
        poVar13 = poVar12;
      }
      if (poVar13 != (T_object *)0x0) {
        uVar5 = poVar13->y;
        *(ushort *)&object->field_0x6c = poVar13->x;
        *(ushort *)&object->field_0x6e = uVar5;
        *(short *)&object->field_0x70 = poVar13->height;
      }
    }
    switch(object->substate) {
    case 0:
      tribe_sky_point(tribe_index,&frame_18.local_18);
      iVar11 = fire_spell_shot(object,spell_table[uVar7].sky_shot,object->tribe,&frame_18.local_18,
                               (uint *)&object->field_0x6c,*(ushort *)&object->field_0x6a,0);
      if (iVar11 != 0) {
        *(byte *)(iVar11 + 0x35) = *(byte *)(iVar11 + 0x35) | 0x40;
        goto switchD_004c1de0_default;
      }
      break;
    case 1:
      poVar13 = (T_object *)0x0;
      if (((*(ushort *)&object->field_0x68 != 0) &&
          (poVar12 = object_by_id[*(ushort *)&object->field_0x68], (poVar12->flags2 & 1) == 0)) &&
         (poVar12->class != 0)) {
        poVar13 = poVar12;
      }
      if (poVar13 != (T_object *)0x0) goto switchD_004c1de0_default;
      iVar11 = fire_spell_shot(object,spell_table[uVar7].shot,tribe_index,(T_position *)&object_00->x,
                               (uint *)&object->field_0x6c,*(ushort *)&object->field_0x6a,
                               (int)object_00);
      if (iVar11 != 0) {
        if ((object_00->vehicle == 0) &&
           (poVar13 = building_at_person((T_object *)object_00,'\0'), poVar13 == (T_object *)0x0)) {
          object_00->height = object_00->height + 0x30;
        }
        goto switchD_004c1de0_default;
      }
      break;
    case 2:
      poVar13 = (T_object *)0x0;
      if (((*(ushort *)&object->field_0x68 != 0) &&
          (poVar12 = object_by_id[*(ushort *)&object->field_0x68], (poVar12->flags2 & 1) == 0)) &&
         (poVar12->class != 0)) {
        poVar13 = poVar12;
      }
      if (poVar13 != (T_object *)0x0) goto switchD_004c1de0_default;
      bVar3 = false;
      if (spell_table[uVar7].reflected != 0) {
        local_22 = CONCAT11((char)((ushort)*(undefined2 *)&object->field_0x6e >> 8),
                            (char)((ushort)*(undefined2 *)&object->field_0x6c >> 8));
        for (poVar13 = object_by_id
                       [(short)(&game_state.cells[0].first_object)
                               [((local_22 & 0xfe) * 2 | local_22 & 0xfe00) * 2]];
            poVar13 != (T_object *)0x0; poVar13 = object_by_id[poVar13->cell_next]) {
          if (bVar3) goto LAB_004c1fe4;
          bVar3 = false;
          if (((poVar13->class == 1) && (poVar13->tribe != tribe_index)) &&
             ((poVar13->flags3 & 0x8000) != 0)) {
            bVar3 = true;
            local_1c = poVar13;
          }
        }
      }
      if (bVar3) {
LAB_004c1fe4:
        frame_18.local_18.height = *(short *)&object->field_0x70;
        frame_18.local_18.x = *(ushort *)&object->field_0x6c;
        frame_18.local_18.y = *(ushort *)&object->field_0x6e;
        uVar10 = game_state.random * 0x24a1 + 0x24df;
        uVar2 = uVar10 >> 0xd;
        game_state.random = uVar2 | uVar10 * 0x80000;
        move_by_angle(&frame_18.local_18,(ushort)uVar2 & 0x7ff,0x1000);
        iVar11 = fire_spell_shot(object,spell_table[uVar7].shot,local_1c->tribe,
                                 (T_position *)&object->field_0x6c,(uint *)&frame_18.local_18,0,0);
        if (iVar11 != 0) goto switchD_004c1de0_default;
      }
      else {
        iVar11 = 0;
        do {
          cVar1 = *(char *)(uVar7 * 0x3e + 0x5a80f8 + iVar11);
          if (cVar1 != '\0') {
            if (cVar1 == '\x14') {
              frame_18.local_8.x = *(ushort *)&object->field_0x6c;
              frame_18.local_8.y = *(ushort *)&object->field_0x6e;
              frame_18.local_8.height = *(short *)&object->field_0x70;
              puVar9 = (ushort *)&object->field_0x72;
            }
            else {
              if (cVar1 == '\x18') {
                puVar8 = (undefined4 *)&object->field_0x72;
              }
              else {
                puVar8 = (undefined4 *)&object->field_0x6c;
              }
              PART(frame_18.local_8,0,4) = *puVar8;
              frame_18.local_8.height = *(short *)(puVar8 + 1);
              puVar9 = &object->turn_to_x;
            }
            frame_18.local_10 = *(undefined4 *)puVar9;
            frame_18.local_c = puVar9[2];
            poVar13 = create_object(7,*(byte *)(uVar7 * 0x3e + 0x5a80f8 + iVar11),tribe_index,
                                    &frame_18.local_8);
            if (poVar13 != (T_object *)0x0) {
              poVar13->turn_to_x = (undefined2)frame_18.local_10;
              poVar13->turn_to_y = PART(frame_18.local_10,2,2);
              *(undefined2 *)&poVar13->field_0x5b = frame_18.local_c;
            }
          }
          iVar11 = iVar11 + 1;
        } while (iVar11 < 5);
      }
      break;
    case 3:
      if ((object->flags2 & 0x40000000) != 0) {
        *(undefined2 *)&object->field_0x68 = 6;
        object->flags2 = object->flags2 & 0xbfffffff;
      }
      sVar6 = *(short *)&object->field_0x68 + -1;
      *(short *)&object->field_0x68 = sVar6;
      if (0 < sVar6) goto switchD_004c1de0_default;
      iVar11 = fire_spell_shot(object,spell_table[uVar7].shot,tribe_index,(T_position *)&object_00->x,
                               (uint *)&object->field_0x6c,*(ushort *)&object->field_0x6a,
                               (int)object_00);
      if (iVar11 != 0) {
        if ((object_00->vehicle == 0) &&
           (poVar13 = building_at_person((T_object *)object_00,'\0'), poVar13 == (T_object *)0x0)) {
          object_00->height = object_00->height + 0x30;
        }
        goto switchD_004c1de0_default;
      }
      break;
    case 4:
      break;
    default:
      goto switchD_004c1de0_default;
    }
  }
  bVar4 = true;
switchD_004c1de0_default:
  if (bVar4) {
    remove_object(object);
  }
  return;
}
