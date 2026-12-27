#include "../original.h"

// 004e7fb0
/* WARNING: Removing unreachable block (ram,0x004e8485) */
/* WARNING: Removing unreachable block (ram,0x004e848f) */
/* Movement of a vehicle on water with its driver's route */

void step_boat_physics(T_object *object)

{
  T_person *ppVar1;
  T_object *poVar2;
  bool bVar3;
  byte bVar4;
  char cVar5;
  short sVar6;
  int iVar7;
  uint uVar8;
  int iVar9;
  T_object *poVar10;
  ushort uVar11;
  short sVar12;
  uint uVar13;
  uint uVar14;
  int iVar15;
  ushort *puVar16;
  struct __attribute__((packed)) { T_position local_30; char gap_28[2]; undefined4 local_28; short local_24; char gap_20[2]; uint local_20; undefined4 local_1c; T_person * local_18; uint local_14; int local_10; int local_c; T_position local_8; char tail[2]; } frame_30;

  uVar14 = 0;
  frame_30.local_c = 0;
  frame_30.local_10 = 0;
  *(byte *)&object->render_flags = (byte)object->render_flags | 0x20;
  object->flags3 = object->flags3 | 0x100;
  if ((object->flags2 & 0x4000) == 0) {
    sVar6 = object->speed;
    if (1 < sVar6) {
      frame_30.local_14 = *(uint *)&object->field_0x92 & 1;
      if (frame_30.local_14 != 0) {
        uVar14 = *(uint *)&object->field_0x92 & 0x100;
      }
      frame_30.local_18 = (T_person *)0x0;
      if (((*(ushort *)&object->field_0x7a != 0) &&
          (ppVar1 = (T_person *)object_by_id[*(ushort *)&object->field_0x7a],
          (ppVar1->flags2 & 1) == 0)) && (ppVar1->class != 0)) {
        frame_30.local_18 = ppVar1;
      }
      if (frame_30.local_18 == (T_person *)0x0) {
        frame_30.local_c = 1;
      }
      else {
        if ((object->field_0xa4 != '\0') && ((object->counter & 7) == 0)) {
          object->field_0xa4 = object->field_0xa4 + -1;
        }
        if (*(short *)&object->field_0xa6 != 0) {
          *(short *)&object->field_0xa6 = *(short *)&object->field_0xa6 + -1;
        }
        frame_30.local_30.x = object->x;
        frame_30.local_30.y = object->y;
        frame_30.local_30.height = object->height;
        iVar15 = (int)sVar6;
        if (sVar6 != 0) {
          iVar7 = (uint)(object->heading & 0x7ff) * 4;
          frame_30.local_30.y = frame_30.local_30.y +
                       (short)((uint)(*(int *)(cosine_table + iVar7) * (int)sVar6) >> 0x10);
          frame_30.local_30.x = frame_30.local_30.x +
                       (short)((uint)(*(int *)(sine_table + iVar7) * (int)sVar6) >> 0x10);
        }
        bVar4 = boat_step_blocked(object,&frame_30.local_30);
        frame_30.local_20 = (uint)bVar4;
        if (((uVar14 != 0) && (frame_30.local_20 == 0)) &&
           ((((object->turn_to_x ^ frame_30.local_30.x) & 0xfe00) != 0 ||
            (((object->turn_to_y ^ frame_30.local_30.y) & 0xfe00) != 0)))) {
          frame_30.local_20 = 5;
        }
        if (frame_30.local_20 == 0) {
          *(undefined2 *)&object->field_0x9c = 0;
        }
        else {
          uVar8 = frame_30.local_20;
          if ((frame_30.local_20 == 6) && (object->field_0x9f == '\0')) {
            object->field_0xa4 = 0;
            *(undefined2 *)&object->field_0x9c = 0;
          }
          while ((uVar8 == 5 && (0 < iVar15))) {
            iVar15 = iVar15 / 2;
            sVar6 = (short)iVar15;
            frame_30.local_30.x = object->x;
            frame_30.local_30.y = object->y;
            frame_30.local_30.height = object->height;
            if (sVar6 != 0) {
              iVar7 = (uint)(object->heading & 0x7ff) * 4;
              frame_30.local_30.y = frame_30.local_30.y +
                           (short)((uint)(*(int *)(cosine_table + iVar7) * (int)sVar6) >> 0x10);
              frame_30.local_30.x = frame_30.local_30.x +
                           (short)((uint)(*(int *)(sine_table + iVar7) * (int)sVar6) >> 0x10);
            }
            bVar4 = boat_step_blocked(object,&frame_30.local_30);
            uVar8 = (uint)bVar4;
            if (((uVar14 != 0) && (uVar8 == 0)) &&
               ((((object->turn_to_x ^ frame_30.local_30.x) & 0xfe00) != 0 ||
                (((object->turn_to_y ^ frame_30.local_30.y) & 0xfe00) != 0)))) {
              uVar8 = 5;
            }
          }
          if (uVar14 == 0) {
            if (*(short *)&object->field_0x9c == 0) {
              iVar7 = 0;
              object->heading = object->angle;
              iVar15 = 1;
              frame_30.local_28 = (uint)(short)object->angle;
              do {
                iVar7 = iVar7 + 1;
                uVar14 = (iVar7 / 2) * iVar15 * 0x80 + frame_30.local_28 & 0x7ff;
                frame_30.local_8.x = frame_30.local_30.x;
                frame_30.local_8.y = frame_30.local_30.y;
                frame_30.local_8.height = frame_30.local_30.height;
                sVar6 = object->speed;
                if (sVar6 != 0) {
                  frame_30.local_8.y = frame_30.local_30.y;
                  frame_30.local_8.y = frame_30.local_8.y +
                              (short)((uint)(*(int *)(cosine_table + uVar14 * 4) * (int)sVar6) >> 0x10)
                  ;
                  frame_30.local_8.x = (short)((uint)(*(int *)(sine_table + uVar14 * 4) * (int)sVar6) >> 0x10)
                              + frame_30.local_30.x;
                }
                cVar5 = boat_step_blocked(object,&frame_30.local_8);
              } while ((cVar5 != '\0') && (iVar15 = -iVar15, iVar7 < 0x10));
              uVar8 = (uint)(short)object->heading;
              if (uVar14 == uVar8) {
                sVar6 = 1;
              }
              else {
                sVar6 = 0;
                iVar15 = uVar8 - (int)(short)uVar14;
                if (iVar15 != 0) {
                  iVar7 = iVar15;
                  if ((int)uVar8 < (int)(short)uVar14) {
                    iVar7 = -iVar15;
                  }
                  if (0x400 < iVar7) {
                    if (iVar15 < 0) {
                      iVar15 = iVar15 + 0x800;
                    }
                    else {
                      iVar15 = iVar15 + -0x800;
                    }
                  }
                  sVar6 = 1;
                  if (iVar15 < 0) {
                    sVar6 = -1;
                  }
                }
                sVar6 = -sVar6;
              }
              *(short *)&object->field_0x9c = sVar6 * 0x44;
              iVar15 = object->speed * 0x18;
              object->speed = (short)((int)(iVar15 + (iVar15 >> 0x1f & 0x1fU)) >> 5);
              if (frame_30.local_20 == 6) {
                object->field_0xa4 = 0;
                object->field_0x9f = 0xc;
                iVar15 = calc_distance_toroidal((short *)&object->x,(short *)&object->turn_to_x);
                if (iVar15 < 0x1001) {
                  object->field_0x9f = 0x26;
                }
              }
            }
          }
          else {
            *(undefined2 *)&object->field_0x9c = 0;
            object->speed = (short)iVar15;
          }
        }
        move_object(object,&frame_30.local_30);
        if (*(short *)&object->field_0x9c == 0) {
          if (frame_30.local_14 == 0) {
            frame_30.local_1c = *(undefined4 *)&frame_30.local_18->waypoint_x;
            uVar14 = frame_30.local_28;
          }
          else {
            PART(frame_30.local_1c,0,2) = object->turn_to_x;
            PART(frame_30.local_1c,2,2) = object->turn_to_y;
            frame_30.local_30.height = 0;
            frame_30.local_30.y = PART(frame_30.local_1c,2,2);
            frame_30.local_30.x = (short)frame_30.local_1c;
            iVar15 = shore_direction(&frame_30.local_1c);
            if (iVar15 < 0) {
              uVar14 = (uint)(short)object->heading;
            }
            else {
              uVar14 = (iVar15 + 4U & 7) << 8;
            }
            iVar7 = (uint)((ushort)uVar14 & 0x7ff) * 4;
            frame_30.local_30.x = frame_30.local_30.x + (short)((uint)(*(int *)(sine_table + iVar7) * 0x110) >> 0x10);
            frame_30.local_30.y = frame_30.local_30.y + (short)((uint)(*(int *)(cosine_table + iVar7) * 0x110) >> 0x10);
            frame_30.local_1c = CONCAT22(frame_30.local_30.y,frame_30.local_30.x);
            if (iVar15 < 0) {
              uVar14 = uVar14 + 0xaa & 0x7ff;
            }
          }
          uVar8 = (uint)(ushort)((short)frame_30.local_1c - object->x);
          uVar13 = (uint)(ushort)(PART(frame_30.local_1c,2,2) - object->y);
          if (0x7fff < uVar8) {
            uVar8 = uVar8 - 0x10000;
          }
          if (0x7fff < uVar13) {
            uVar13 = uVar13 - 0x10000;
          }
          uVar11 = calc_angle(uVar8,-uVar13);
          uVar8 = uVar11 & 0x7ff;
          if (uVar8 != (int)(short)object->heading) {
            iVar7 = (int)(short)uVar8 - (int)(short)object->heading;
            iVar15 = iVar7;
            if (iVar7 < 0) {
              iVar15 = -iVar7;
            }
            if (0x400 < iVar15) {
              iVar15 = 0x800 - iVar15;
            }
            sVar6 = (short)iVar15;
            sVar12 = 0;
            if (iVar7 != 0) {
              iVar15 = iVar7;
              if (iVar7 < 0) {
                iVar15 = -iVar7;
              }
              if (0x400 < iVar15) {
                if (iVar7 < 0) {
                  iVar7 = iVar7 + 0x800;
                }
                else {
                  iVar7 = iVar7 + -0x800;
                }
              }
              sVar12 = 1;
              if (iVar7 < 0) {
                sVar12 = -1;
              }
            }
            if (frame_30.local_14 == 0) {
              iVar15 = sVar6 * 7;
              iVar15 = (int)(iVar15 + (iVar15 >> 0x1f & 0x1fU)) >> 5;
              if (iVar15 < 0x11) {
                iVar15 = 0x11;
              }
            }
            else {
              iVar15 = 0x4f;
            }
            if (iVar15 < sVar6) {
              sVar6 = (short)iVar15;
            }
            object->heading = sVar12 * sVar6 + object->heading & 0x7ff;
          }
          if (frame_30.local_14 != 0) {
            uVar8 = uVar14;
          }
          uVar11 = object->angle;
          if (uVar8 != (int)(short)uVar11) {
            iVar7 = (int)(short)uVar8 - (int)(short)uVar11;
            iVar15 = iVar7;
            if (iVar7 < 0) {
              iVar15 = -iVar7;
            }
            if (0x400 < iVar15) {
              iVar15 = 0x800 - iVar15;
            }
            sVar6 = (short)iVar15;
            sVar12 = 0;
            if (iVar7 != 0) {
              iVar15 = iVar7;
              if (iVar7 < 0) {
                iVar15 = -iVar7;
              }
              if (0x400 < iVar15) {
                if (iVar7 < 0) {
                  iVar7 = iVar7 + 0x800;
                }
                else {
                  iVar7 = iVar7 + -0x800;
                }
              }
              sVar12 = 1;
              if (iVar7 < 0) {
                sVar12 = -1;
              }
            }
            if (frame_30.local_14 == 0) {
              iVar15 = sVar6 * 10;
              iVar15 = (int)(iVar15 + (iVar15 >> 0x1f & 0x1fU)) >> 5;
              if (iVar15 < 0xb) {
                iVar15 = 0xb;
              }
            }
            else {
              iVar15 = 0x38;
            }
            if (iVar15 < sVar6) {
              sVar6 = (short)iVar15;
            }
            object->angle = sVar12 * sVar6 + uVar11 & 0x7ff;
          }
        }
        else {
          uVar11 = object->heading + *(short *)&object->field_0x9c & 0x7ff;
          object->heading = uVar11;
          object->angle = uVar11;
          if (((object->field_0x9f == '\0') && (*(short *)&object->field_0xa6 == 0)) &&
             ((object->field_0xa4 == 0 || (0x18 < (byte)object->field_0xa4)))) {
            object->field_0xa4 = 0;
            frame_30.local_10 = 1;
          }
          object->field_0xa4 = object->field_0xa4 + '\x01';
        }
        if ((object->angle != object->heading) && (object->speed != 0)) {
          object->render_flags = object->render_flags & 0xffdf;
          iVar7 = (int)(short)object->angle - (int)(short)object->heading;
          iVar15 = iVar7;
          if (iVar7 < 0) {
            iVar15 = -iVar7;
          }
          if (0x400 < iVar15) {
            iVar15 = 0x800 - iVar15;
          }
          sVar6 = 0;
          if (iVar7 != 0) {
            iVar9 = iVar7;
            if (iVar7 < 0) {
              iVar9 = -iVar7;
            }
            if (0x400 < iVar9) {
              if (iVar7 < 0) {
                iVar7 = iVar7 + 0x800;
              }
              else {
                iVar7 = iVar7 + -0x800;
              }
            }
            sVar6 = 1;
            if (iVar7 < 0) {
              sVar6 = -1;
            }
          }
          iVar15 = (int)(short)iVar15 / 2;
          if (iVar15 < 0) {
            iVar15 = 0;
          }
          if (0xaa < iVar15) {
            iVar15 = 0xaa;
          }
          *(ushort *)&object->field_0x6e = sVar6 * (short)iVar15 & 0x7ff;
        }
        if ((((byte)level_flags & 4) != 0) && (frame_30.local_18->tribe == player_tribe)) {
          uVar14 = *(uint *)&frame_30.local_18->x;
          iVar15 = 0;
          bVar3 = false;
          frame_30.local_24 = frame_30.local_18->height;
          uVar8 = frame_30.local_18->heading & 0x7ff;
          uVar13 = (*(int *)(sine_table + uVar8 * 4) << 9) >> 0x10;
          PART(frame_30.local_28,0,2) = (ushort)uVar14;
          PART(frame_30.local_28,2,2) = (short)(uVar14 >> 0x10);
          sVar6 = (ushort)frame_30.local_28;
          sVar12 = PART(frame_30.local_28,2,2);
          frame_30.local_28 = uVar14;
          do {
            PART(frame_30.local_28,0,2) = CONCAT11((char)((ushort)sVar12 >> 8),(char)((ushort)sVar6 >> 8));
            if (((&game_state.cells[0].flags)
                 [((ushort)frame_30.local_28 & 0xfe) * 2 | (ushort)frame_30.local_28 & 0xfe00] & 8) == 0) {
              bVar3 = true;
              break;
            }
            PART(frame_30.local_20,0,2) = (short)((uint)(*(int *)(sine_table + uVar8 * 4) << 9) >> 0x10);
            sVar6 = sVar6 + (short)frame_30.local_20;
            iVar15 = iVar15 + 1;
            sVar12 = sVar12 + (short)((uint)(*(int *)(cosine_table + uVar8 * 4) << 9) >> 0x10);
          } while (iVar15 < 5);
          frame_30.local_20 = uVar13;
          if (bVar3) {
            frame_30.local_28 = CONCAT31(((B3 *)((uint8_t *)&(frame_30.local_28) + 1))->v,(char)(object->x >> 8)) & 0xfffffffe;
            frame_30.local_28 = CONCAT22(PART(frame_30.local_28,2,2),CONCAT11((char)(object->y >> 8),(undefined1)frame_30.local_28)
                               ) & 0xfffffeff;
            reveal_cells(2,frame_30.local_28);
          }
        }
        if (frame_30.local_10 == 0) {
          advance_route(frame_30.local_18);
        }
        else {
          *(undefined2 *)&object->field_0xa6 = 0x20;
          iVar15 = (int)vehicle_types[object->model].seats;
          if (0 < iVar15) {
            puVar16 = (ushort *)&object->field_0x7a;
            do {
              poVar10 = (T_object *)0x0;
              if (((*puVar16 != 0) && (poVar2 = object_by_id[*puVar16], (poVar2->flags2 & 1) == 0))
                 && (poVar2->class != 0)) {
                poVar10 = poVar2;
              }
              if ((poVar10 != (T_object *)0x0) && (poVar10->route != 0)) {
                poVar10->flags2 = poVar10->flags2 | 0x80000000;
              }
              puVar16 = puVar16 + 1;
              iVar15 = iVar15 + -1;
            } while (iVar15 != 0);
          }
        }
      }
      if (frame_30.local_c != 0) {
        object->field_0xa4 = 0;
        frame_30.local_30.x = object->x;
        frame_30.local_30.y = object->y;
        frame_30.local_30.height = object->height;
        sVar6 = object->speed;
        if (frame_30.local_14 == 0) {
          uVar11 = object->angle;
        }
        else {
          uVar11 = coast_heading(&object->turn_to_x,
                                 CONCAT22((short)((uint)&object->x >> 0x10),object->angle));
        }
        object->heading = uVar11;
        if (sVar6 != 0) {
          frame_30.local_30.y = frame_30.local_30.y +
                       (short)((uint)(*(int *)(cosine_table + (uint)(uVar11 & 0x7ff) * 4) * (int)sVar6)
                              >> 0x10);
          frame_30.local_30.x = frame_30.local_30.x +
                       (short)((uint)(*(int *)(sine_table + (uint)(uVar11 & 0x7ff) * 4) * (int)sVar6)
                              >> 0x10);
        }
        cVar5 = boat_step_blocked(object,&frame_30.local_30);
        if (cVar5 == '\0') {
          move_object(object,&frame_30.local_30);
        }
      }
    }
    if (object->push_height == 0) {
      iVar15 = calc_point_height(object->x,object->y);
      object->height = (short)iVar15;
    }
  }
  return;
}
