#include "../original.h"

// 0050f490
/* WARNING: Removing unreachable block (ram,0x0050fda0) */
/* WARNING: Removing unreachable block (ram,0x0050fcd1) */
/* WARNING: Removing unreachable block (ram,0x0050fcdb) */
/* WARNING: Removing unreachable block (ram,0x0050fdaa) */
/* Tornado: move, lift people, damage buildings, trees and vehicles below it, then fade */

void step_tornado(T_object *object)

{
  byte bVar1;
  T_object *poVar2;
  ushort uVar3;
  int iVar4;
  uint uVar5;
  uint uVar6;
  T_object *poVar7;
  short sVar8;
  uint uVar9;
  T_object *poVar10;
  T_object *poVar11;
  undefined4 uVar12;
  undefined2 local_42;
  undefined2 local_40;
  undefined2 local_3e;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  sVar8 = *(short *)&object->field_0x72 + -1;
  *(short *)&object->field_0x72 = sVar8;
  if (object->motion_timer != 0) {
    object->motion_timer = object->motion_timer + -1;
  }
  if ((sVar8 != 0) || (object->substate == 0)) {
    if ((object->flags4 & 0x10) == 0) {
      play_sound(object,0xa3,0x40);
    }
    frame_8.local_8.x = object->x;
    frame_8.local_8.y = object->y;
    frame_8.local_8.height = object->height;
    move_by_angle(&frame_8.local_8,object->heading,object->speed);
    move_object(object,&frame_8.local_8);
    iVar4 = calc_point_height(object->x,object->y);
    object->flags4 = object->flags4 & 0xfffffbff;
    object->height = (short)iVar4;
    if (object->substate == 0) {
      poVar10 = (T_object *)0x0;
      frame_8.local_8.x = object->x;
      frame_8.local_8.y = object->y;
      frame_8.local_8.height = object->height + 0x5a0;
      if (*(ushort *)&object->field_0x74 != 0) {
        poVar10 = object_by_id[*(ushort *)&object->field_0x74];
      }
      for (; poVar10 != (T_object *)0x0; poVar10 = object_by_id[*(ushort *)&poVar10->field_0x74]) {
        uVar5 = game_state.random * 0x24a1 + 0x24df;
        uVar6 = uVar5 >> 0xd;
        uVar9 = (uVar6 | uVar5 * 0x80000) * 0x24a1 + 0x24df;
        uVar5 = uVar9 >> 0xd;
        game_state.random = uVar5 | uVar9 * 0x80000;
        frame_8.local_8.height = frame_8.local_8.height + -0x5a;
        frame_8.local_8.y = frame_8.local_8.y + (((ushort)uVar5 & 0x27) - 0x14);
        frame_8.local_8.x = frame_8.local_8.x + (((ushort)uVar6 & 0x27) - 0x14);
        move_object(poVar10,&frame_8.local_8);
        if (*(ushort *)&poVar10->field_0x74 != 0) {
          poVar10->palette = object_by_id[*(ushort *)&poVar10->field_0x74]->palette;
        }
        if (*(ushort *)&poVar10->field_0x74 == 0) break;
      }
      local_3e = CONCAT11(PART(frame_8.local_8.y,1,1),PART(frame_8.local_8.x,1,1));
      uVar6 = (local_3e & 0xfe) * 2 | local_3e & 0xfe00;
      iVar4 = uVar6 * 4;
      if (poVar10 != (T_object *)0x0) {
        if ((terrain_categories[(&game_state.cells[0].category)[iVar4] & 0xf].kind & 2) == 0) {
          bVar1 = (&game_state.cells[0].cliff)[iVar4];
          if (bVar1 < 0xd5) {
            if (bVar1 < 0xc9) {
              poVar10->palette = 0xfe;
              if (bVar1 < 0x80) {
                poVar10->palette = 4;
              }
            }
            else {
              poVar10->palette = 3;
            }
          }
          else {
            poVar10->palette = 0xff;
          }
        }
        else {
          poVar10->palette = 5;
        }
      }
      uVar3 = (&game_state.cells[0].first_object)[uVar6 * 2];
      if (uVar3 != 0) {
        poVar10 = object_by_id[(short)uVar3];
        while (poVar7 = poVar10, poVar7 != (T_object *)0x0) {
          poVar10 = object_by_id[poVar7->cell_next];
          bVar1 = poVar7->class;
          if (bVar1 == 1) {
            if ((poVar7->flags4 & 0x800) == 0) {
              if (((poVar7->model != 8) && ((poVar7->flags3 & 0x8000) == 0)) &&
                 (poVar7->state != 0x18)) {
                if ((poVar7->flags2 & 0x800000) != 0) {
                  local_40 = CONCAT11((char)(poVar7->y >> 8),(char)(poVar7->x >> 8));
                  leave_building_slot(object_by_id
                                      [(&game_state.cells[0].building)
                                       [((local_40 & 0xfe) * 2 | local_40 & 0xfe00) * 2] & 0x3ff],
                                      (int)poVar7);
                }
                if ((poVar7->flags2 & 0x100000) == 0) {
                  poVar7->field_0x7d = poVar7->state;
                  empty_unit_function(poVar7);
                  poVar7->state = 0x18;
                  init_object_state(poVar7);
                  if (poVar7->model == 7) {
                    if (poVar7->tribe == player_tribe) {
                      uVar12 = 0x1a;
                    }
                    else {
                      uVar12 = 0x89;
                    }
                  }
                  else {
                    uVar12 = 0xd2;
                  }
                  play_sound(poVar7,uVar12,0);
                  *(ushort *)&poVar7->field_0x89 = object->id;
                }
              }
            }
            else {
              poVar7->field_0x93 = poVar7->field_0x93 | 2;
            }
          }
          else if (bVar1 == 7) {
            if ((poVar7->model == 0x1b) && (poVar7->substate < 4)) {
              uVar5 = game_state.random * 0x24a1 + 0x24df;
              uVar6 = uVar5 >> 0xd;
              game_state.random = uVar6 | uVar5 * 0x80000;
              poVar7->substate = ((byte)uVar6 & 3) + 4;
              *(ushort *)&poVar7->field_0x74 = object->id;
            }
          }
          else if (bVar1 == 2) {
            if (((unit_type_array_building[poVar7->model].flags & 0x8000) == 0) &&
               (uVar5 = game_state.random * 0x24a1 + 0x24df, uVar6 = uVar5 >> 0xd,
               game_state.random = uVar6 | uVar5 * 0x80000, ((byte)uVar6 & 7) < 2)) {
              bVar1 = poVar7->draw_stage;
              poVar11 = (T_object *)0x0;
              poVar7->draw_stage = bVar1 - 1;
              knock_out_logs(poVar7,1);
              record_building_attacker(poVar7,object->tribe);
              if ((*(ushort *)&poVar7->field_0x82 != 0) &&
                 ((poVar2 = object_by_id[*(ushort *)&poVar7->field_0x82], (poVar2->flags2 & 1) == 0
                  && (poVar2->class != 0)))) {
                poVar11 = poVar2;
              }
              if (poVar11 != (T_object *)0x0) {
                reset_repair_wait(poVar11);
                record_plan_attacker(poVar11,object->tribe);
              }
              if ((poVar7->class == 0) || (poVar7->draw_stage != bVar1)) {
                collapse_building_faces(poVar7,0,1,bVar1,object,0,0xffffffff,0xffffffff,0);
                play_sound(poVar7,0x12,0);
              }
            }
          }
          else if (bVar1 == 5) {
            bVar1 = poVar7->model;
            if (bVar1 < 7) {
              uVar5 = game_state.random * 0x24a1 + 0x24df;
              uVar6 = uVar5 >> 0xd;
              game_state.random = uVar6 | uVar5 * 0x80000;
              if (((byte)uVar6 & 7) < 4) {
                if ((99 < *(short *)&poVar7->field_0x84) &&
                   (poVar11 = create_object(7,0x39,0xff,(T_position *)&poVar7->x),
                   poVar11 != (T_object *)0x0)) {
                  play_sound(poVar11,0xd4,0);
                  *(ushort *)&poVar11->field_0x72 = object->id;
                  poVar11->flags4 = poVar11->flags4 | 0x400;
                }
                take_timber(poVar7,-100,-1);
              }
            }
            else if (bVar1 < 9) {
              delete_object(poVar7);
            }
            else if (bVar1 == 0xb) {
              poVar11 = (T_object *)0x0;
              if (((*(ushort *)&poVar7->field_0x91 != 0) &&
                  (poVar2 = object_by_id[*(ushort *)&poVar7->field_0x91], (poVar2->flags2 & 1) == 0)
                  ) && (poVar2->class != 0)) {
                poVar11 = poVar2;
              }
              if (poVar11 == (T_object *)0x0) {
                *(ushort *)&poVar7->field_0x91 = object->id;
                poVar7->flags4 = poVar7->flags4 | 0x400;
              }
            }
          }
          else if ((bVar1 == 4) &&
                  (poVar7 = create_object(7,1,object->tribe,(T_position *)&poVar7->x),
                  poVar7 != (T_object *)0x0)) {
            *(undefined4 *)&poVar7->field_0x68 = 3;
            *(undefined2 *)&poVar7->field_0x70 = 2;
            *(undefined2 *)&poVar7->field_0x72 = 5;
            *(undefined2 *)&poVar7->draw_stage = 0x62;
            *(undefined2 *)&poVar7->field_0x74 = 0x8c;
            poVar7->field_0x7b = 1;
            poVar7->field_0x7d = 0;
            *(undefined2 *)&poVar7->field_0x76 = 2;
            *(int *)&poVar7->field_0x6c = (int)*(short *)&poVar7->field_0x72 << 8;
          }
        }
      }
    }
    else {
      if (*(short *)&object->field_0x72 < 0xc) {
        stop_object_sound(0xa3,object);
      }
      frame_8.local_8.x = object->x;
      frame_8.local_8.y = object->y;
      poVar10 = (T_object *)0x0;
      frame_8.local_8.height = object->height + (*(short *)&object->field_0x72 + -8) * 0x5a;
      if (*(ushort *)&object->field_0x74 != 0) {
        poVar10 = object_by_id[*(ushort *)&object->field_0x74];
      }
      for (; poVar10 != (T_object *)0x0; poVar10 = object_by_id[*(ushort *)&poVar10->field_0x74]) {
        uVar5 = game_state.random * 0x24a1 + 0x24df;
        uVar6 = uVar5 >> 0xd;
        uVar9 = (uVar6 | uVar5 * 0x80000) * 0x24a1 + 0x24df;
        uVar5 = uVar9 >> 0xd;
        game_state.random = uVar5 | uVar9 * 0x80000;
        frame_8.local_8.height = frame_8.local_8.height + -0x5a;
        frame_8.local_8.y = frame_8.local_8.y + (((ushort)uVar5 & 0x27) - 0x14);
        frame_8.local_8.x = frame_8.local_8.x + (((ushort)uVar6 & 0x27) - 0x14);
        move_object(poVar10,&frame_8.local_8);
        if (*(ushort *)&poVar10->field_0x74 != 0) {
          poVar10->palette = object_by_id[*(ushort *)&poVar10->field_0x74]->palette;
        }
        if (*(ushort *)&poVar10->field_0x74 == 0) break;
      }
      local_42 = CONCAT11(PART(frame_8.local_8.y,1,1),PART(frame_8.local_8.x,1,1));
      iVar4 = ((local_42 & 0xfe) * 2 | local_42 & 0xfe00) * 4;
      if (poVar10 != (T_object *)0x0) {
        if ((terrain_categories[(&game_state.cells[0].category)[iVar4] & 0xf].kind & 2) == 0) {
          bVar1 = (&game_state.cells[0].cliff)[iVar4];
          if (bVar1 < 0xd5) {
            if (bVar1 < 0xc9) {
              poVar10->palette = 0xfe;
              if (bVar1 < 0x80) {
                poVar10->palette = 4;
              }
            }
            else {
              poVar10->palette = 3;
            }
          }
          else {
            poVar10->palette = 0xff;
          }
        }
        else {
          poVar10->palette = 5;
        }
      }
      poVar10 = (T_object *)0x0;
      if (*(ushort *)&object->field_0x74 != 0) {
        poVar10 = object_by_id[*(ushort *)&object->field_0x74];
        *(undefined2 *)&object->field_0x74 = *(undefined2 *)&poVar10->field_0x74;
      }
      if (poVar10 != (T_object *)0x0) {
        delete_object(poVar10);
      }
    }
    poVar10 = create_object(7,0x2b,object->tribe,&frame_8.local_8);
    if (poVar10 != (T_object *)0x0) {
      poVar10->flags4 = poVar10->flags4 | 0x400000;
    }
    sVar8 = *(short *)&object->field_0x76 + -1;
    *(short *)&object->field_0x76 = sVar8;
    if (sVar8 < 1) {
      if (object->motion_timer == 0) {
        uVar5 = game_state.random * 0x24a1 + 0x24df;
        uVar6 = uVar5 >> 0xd;
        game_state.random = uVar6 | uVar5 * 0x80000;
        *(ushort *)&object->field_0x76 = (ushort)uVar6 & 0x1f;
        uVar6 = (uint)(ushort)(object->x - object->turn_x);
        uVar5 = (uint)(ushort)(object->y - object->turn_y);
        if (0x7fff < uVar6) {
          uVar6 = uVar6 - 0x10000;
        }
        if (0x7fff < uVar5) {
          uVar5 = uVar5 - 0x10000;
        }
        uVar3 = calc_angle(uVar6,-uVar5);
        uVar6 = game_state.random * 0x24a1 + 0x24df;
        game_state.random = uVar6 >> 0xd | uVar6 * 0x80000;
        uVar3 = ((uVar3 & 0x7ff) + (short)((ulonglong)game_state.random % 0x355)) - 0x1aa;
      }
      else {
        uVar5 = game_state.random * 0x24a1 + 0x24df;
        uVar6 = uVar5 >> 0xd;
        game_state.random = uVar6 | uVar5 * 0x80000;
        *(ushort *)&object->field_0x76 = (ushort)uVar6 & 7;
        uVar6 = (uint)(ushort)(object->goal_x - object->x);
        uVar5 = (uint)(ushort)(object->goal_y - object->y);
        if (0x7fff < uVar6) {
          uVar6 = uVar6 - 0x10000;
        }
        if (0x7fff < uVar5) {
          uVar5 = uVar5 - 0x10000;
        }
        uVar3 = calc_angle(uVar6,-uVar5);
        uVar6 = game_state.random * 0x24a1 + 0x24df;
        game_state.random = uVar6 >> 0xd | uVar6 * 0x80000;
        uVar3 = ((uVar3 & 0x7ff) + (short)((ulonglong)game_state.random % 0x1c7)) - 0xe3;
      }
      object->heading = uVar3 & 0x7ff;
    }
  }
  if (*(short *)&object->field_0x72 == 0) {
    *(undefined2 *)&object->field_0x72 = 0x18;
    bVar1 = object->substate;
    object->substate = bVar1 + 1;
    if (bVar1 != 0) {
      remove_object(object);
    }
  }
  return;
}
