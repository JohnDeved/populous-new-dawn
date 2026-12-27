#include "../original.h"

// 004ef7f0
/* Give the followers that share a guard order (order 11) places on a circle and turn it */

void step_guard_orders(void)

{
  undefined1 *puVar1;
  byte *pbVar2;
  char cVar3;
  short sVar4;
  T_object *poVar5;
  T_object *poVar6;
  T_person *ppVar7;
  uint *puVar8;
  bool bVar9;
  bool bVar10;
  char cVar11;
  ushort uVar12;
  ushort uVar13;
  ushort uVar14;
  ushort uVar15;
  ushort uVar16;
  ushort uVar17;
  char cVar18;
  T_order *poVar19;
  byte bVar20;
  char cVar21;
  short sVar22;
  ushort uVar23;
  int iVar24;
  uint uVar25;
  int iVar26;
  int iVar27;
  uint uVar28;
  int *piVar29;
  int iVar30;
  int iVar31;
  int iVar32;
  T_order *poVar33;
  T_position *ppVar34;
  bool bVar35;
  undefined2 local_3e4;
  undefined2 local_3e2;
  ushort local_3e0;
  char local_3de;
  char cStack_3dd;
  undefined2 local_3dc;
  ushort local_3da;
  uint local_3d4;
  int local_3cc;
  T_person *local_3c8;
  int local_3a8;
  struct __attribute__((packed)) { short local_3a0; ushort local_39e; int local_39c; int local_398; int local_394; uint local_390; int local_38c; int local_388; int local_384; int local_380; int local_37c; int aiStack_378[4]; int local_368; ushort local_364[2]; int local_360; ushort local_35c; char gap_358[2]; int local_358; ushort local_354; char gap_350[2]; int local_350; ushort local_34c; char gap_348[2]; int local_348; ushort local_344; char gap_340[2]; int local_340; ushort local_33c; char gap_338[2]; int local_338; ushort local_334; char gap_330[2]; int local_330; ushort local_32c; char gap_328[2]; int local_328; ushort local_324; char gap_320[2]; T_position local_320[133]; char tail[2]; } frame_3a0;

  iVar24 = (int)(short)game_state.order_count;
  poVar19 = game_state.orders;
  do {
    do {
      do {
        poVar33 = poVar19;
        poVar19 = poVar33 + 1;
        if (iVar24 == 0) {
          return;
        }
      } while ((((poVar33[1].references == 0) || (iVar24 = iVar24 + -1, poVar19->command != 0xb)) ||
               (poVar33[1].object == 0)) ||
              (poVar5 = object_by_id[poVar33[1].object],
              *(uint *)&poVar5->field_0x68 == game_state.turn));
      local_3c8 = (T_person *)0x0;
      local_3d4 = 0;
      frame_3a0.local_394 = (int)poVar5->tribe;
      local_3dc = CONCAT11((char)(poVar5->y >> 8),(char)(poVar5->x >> 8));
      uVar25 = (local_3dc & 0xfe) * 2 | local_3dc & 0xfe00;
      frame_3a0.local_39c = uVar25 * 4 + 0x8a03e4;
      for (poVar6 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar25 * 2]];
          poVar6 != (T_object *)0x0; poVar6 = object_by_id[poVar6->cell_next]) {
        if (((poVar6->class == 10) && (poVar6->model == 10)) && (poVar6->tribe == frame_3a0.local_394)) {
          poVar6->flags3 = poVar6->flags3 | 0x10;
          *(undefined2 *)&poVar6->field_0x6e = *(undefined2 *)&poVar6->field_0x6c;
          if (poVar6->draw_stage == 0) {
            cVar21 = poVar6->field_0x76;
            local_3de = (char)*(undefined2 *)&poVar6->field_0x72;
            cStack_3dd = (char)((ushort)*(undefined2 *)&poVar6->field_0x72 >> 8);
            cStack_3dd = cStack_3dd - (poVar6->field_0x77 + '\x02');
            frame_3a0.local_388 = cVar21 + 3;
            frame_3a0.local_398 = 0;
            for (iVar30 = (char)poVar6->field_0x77 + 3;
                local_3e2 = CONCAT11(cStack_3dd,local_3de - (cVar21 + '\x02')), iVar26 = frame_3a0.local_388,
                iVar30 != 0; iVar30 = iVar30 + -1) {
              for (; iVar26 != 0; iVar26 = iVar26 + -1) {
                for (ppVar7 = (T_person *)
                              object_by_id
                              [(short)(&game_state.cells[0].first_object)
                                      [((local_3e2 & 0xfe) * 2 | local_3e2 & 0xfe00) * 2]];
                    ppVar7 != (T_person *)0x0; ppVar7 = (T_person *)object_by_id[ppVar7->cell_next]) {
                  if (((ppVar7->class == 1) && (ppVar7->tribe == frame_3a0.local_394)) &&
                     (ppVar7->state == 10)) {
                    poVar33 = (T_order *)0x0;
                    uVar28 = (uint)ppVar7->immediate_order;
                    if ((uVar28 != 0) ||
                       (uVar28 = (uint)ppVar7->orders[ppVar7->order_cursor], uVar28 != 0)) {
                      poVar33 = game_state.orders + uVar28;
                    }
                    if ((((poVar33 != (T_order *)0x0) && ((poVar33->flags & 1) == 0)) &&
                        (poVar33->command == 0xb)) &&
                       ((game_state.orders[ppVar7->orders[ppVar7->order_cursor]].object ==
                         poVar6->id && (ppVar7->order_aux != 0)))) {
                      frame_3a0.local_398 = frame_3a0.local_398 + 1;
                      local_3d4 = local_3d4 + 1;
                      if (local_3c8 == (T_person *)0x0) {
                        ppVar7->link = 0;
                        local_3c8 = ppVar7;
                      }
                      else {
                        ppVar7->link = local_3c8->id;
                        local_3c8 = ppVar7;
                      }
                    }
                  }
                }
                local_3e2 = CONCAT11(PART(local_3e2,1,1),(char)local_3e2 + '\x02');
              }
              cStack_3dd = PART(local_3e2,1,1) + '\x02';
            }
            *(undefined2 *)&poVar6->field_0x6c = (undefined2)frame_3a0.local_398;
          }
          *(uint *)&poVar6->field_0x68 = game_state.turn;
        }
      }
      sVar4 = *(short *)&poVar5->field_0x70;
      for (poVar6 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar25 * 2]];
          poVar6 != (T_object *)0x0; poVar6 = object_by_id[poVar6->cell_next]) {
        if ((poVar6->flags3 & 0x10) != 0) {
          poVar6->flags3 = poVar6->flags3 & 0xffffffef;
          *(undefined2 *)&poVar6->field_0x70 = (undefined2)local_3d4;
        }
      }
    } while (local_3d4 == 0);
    bVar9 = true;
    bVar10 = false;
    switch(poVar5->substate) {
    case 0:
      bVar9 = false;
      if ((poVar5->flags2 & 0x40000000) != 0) {
        poVar5->flags2 = poVar5->flags2 & 0xbfffffff;
        poVar5->field_0x79 = 6;
      }
      puVar1 = &poVar5->field_0x79;
      *puVar1 = *puVar1 + -1;
      if (*puVar1 == '\0') {
        bVar20 = 1;
        uVar28 = game_state.random * 0x24a1 + 0x24df;
        uVar25 = uVar28 >> 0xd;
        game_state.random = uVar25 | uVar28 * 0x80000;
        uVar25 = uVar25 & 0x1f;
        if (uVar25 < 4) {
          if ((uVar25 < 2) && (5 < (int)local_3d4)) {
            bVar20 = 4;
          }
          else if (3 < (int)local_3d4) {
            bVar20 = 2;
          }
        }
        poVar5->substate = bVar20;
LAB_004efcb3:
        poVar5->flags2 = poVar5->flags2 | 0x40000000;
      }
      break;
    case 1:
      if ((poVar5->flags2 & 0x40000000) != 0) {
        poVar5->flags2 = poVar5->flags2 & 0xbfffffff;
        poVar5->field_0x79 = 6;
      }
      uVar23 = poVar5->angle + 0x2d;
      poVar5->angle = uVar23;
      poVar5->angle = uVar23 & 0x7ff;
      cVar21 = poVar5->field_0x79 + -1;
      poVar5->field_0x79 = cVar21;
      if (cVar21 == '\0') {
        poVar5->substate = 0;
        goto LAB_004efcb3;
      }
      break;
    case 2:
    case 3:
      if ((poVar5->flags2 & 0x40000000) != 0) {
        poVar5->flags2 = poVar5->flags2 & 0xbfffffff;
      }
      if (poVar5->substate == 2) {
        sVar22 = *(short *)&poVar5->field_0x74 + -0x39;
        *(short *)&poVar5->field_0x74 = sVar22;
        if (sVar22 < 0x99) {
          *(undefined2 *)&poVar5->field_0x74 = 0x98;
          poVar5->substate = 3;
LAB_004efc3d:
          poVar5->flags2 = poVar5->flags2 | 0x40000000;
        }
      }
      else {
        sVar22 = *(short *)&poVar5->field_0x74 + 0x39;
        *(short *)&poVar5->field_0x74 = sVar22;
        if (0x25f < sVar22) {
          *(undefined2 *)&poVar5->field_0x74 = 0x260;
          poVar5->substate = 1;
          goto LAB_004efc3d;
        }
      }
      uVar23 = poVar5->angle + 0x2d;
      poVar5->angle = uVar23;
      poVar5->angle = uVar23 & 0x7ff;
      break;
    case 4:
      if ((poVar5->flags2 & 0x40000000) != 0) {
        poVar5->flags2 = poVar5->flags2 & 0xbfffffff;
        poVar5->field_0x79 = 0xff;
        poVar5->field_0x7a = 1;
      }
      bVar10 = true;
      cVar21 = poVar5->field_0x7a + -1;
      poVar5->field_0x7a = cVar21;
      if (cVar21 == '\0') {
        poVar5->field_0x7a = 2;
        cVar21 = poVar5->field_0x79 + '\x01';
        poVar5->field_0x79 = cVar21;
        if (((int)local_3d4 < (int)cVar21) || ('d' < cVar21)) {
          poVar5->substate = 1;
          goto LAB_004efcb3;
        }
      }
    }
    bVar35 = (int)sVar4 != local_3d4;
    if ((bVar35) || (bVar9)) {
      if (99 < (int)local_3d4) {
        local_3d4 = 100;
      }
      local_3da = CONCAT11((char)(poVar5->y >> 8),(char)(poVar5->x >> 8)) & 0xfefe;
      PART(local_3e4,0,1) = (char)local_3da;
      cVar11 = (char)local_3e4;
      PART(local_3e4,1,1) = (char)(local_3da >> 8);
      cVar18 = PART(local_3e4,1,1);
      PART(local_3e4,1,1) = PART(local_3e4,1,1) + '\x02';
      local_3e4 = CONCAT11(PART(local_3e4,1,1),(char)local_3e4 + -2);
      uVar23 = local_3e4;
      frame_3a0.local_364[0] = local_3e4;
      local_3e4 = CONCAT11(PART(local_3e4,1,1),cVar11);
      uVar12 = local_3e4;
      frame_3a0.local_35c = local_3e4;
      cVar21 = cVar11 + '\x02';
      local_3e4 = CONCAT11(PART(local_3e4,1,1),cVar21);
      uVar13 = local_3e4;
      frame_3a0.local_354 = local_3e4;
      local_3e4 = CONCAT11(cVar18,cVar21);
      uVar14 = local_3e4;
      frame_3a0.local_34c = local_3e4;
      cVar3 = cVar18 + -2;
      local_3e4 = CONCAT11(cVar3,cVar21);
      uVar15 = local_3e4;
      frame_3a0.local_344 = local_3e4;
      local_3e4 = CONCAT11(cVar3,cVar11);
      uVar16 = local_3e4;
      frame_3a0.local_33c = local_3e4;
      local_3e4 = CONCAT11(cVar3,cVar11 + -2);
      uVar17 = local_3e4;
      frame_3a0.local_334 = local_3e4;
      local_3e4 = CONCAT11(cVar18,cVar11 + -2);
      frame_3a0.local_32c = local_3e4;
      frame_3a0.local_324 = local_3da;
      frame_3a0.local_368 = ((uVar23 & 0xfe) * 2 | uVar23 & 0xfe00) * 4 + 0x8a03e4;
      frame_3a0.local_360 = ((uVar12 & 0xfe) * 2 | uVar12 & 0xfe00) * 4 + 0x8a03e4;
      frame_3a0.local_358 = ((uVar13 & 0xfe) * 2 | uVar13 & 0xfe00) * 4 + 0x8a03e4;
      frame_3a0.local_350 = ((uVar14 & 0xfe) * 2 | uVar14 & 0xfe00) * 4 + 0x8a03e4;
      frame_3a0.local_348 = ((uVar15 & 0xfe) * 2 | uVar15 & 0xfe00) * 4 + 0x8a03e4;
      frame_3a0.local_340 = ((uVar16 & 0xfe) * 2 | uVar16 & 0xfe00) * 4 + 0x8a03e4;
      frame_3a0.local_338 = ((uVar17 & 0xfe) * 2 | uVar17 & 0xfe00) * 4 + 0x8a03e4;
      frame_3a0.local_330 = ((local_3e4 & 0xfe) * 2 | local_3e4 & 0xfe00) * 4 + 0x8a03e4;
      piVar29 = &frame_3a0.local_368;
      bVar9 = true;
      frame_3a0.local_328 = ((local_3da & 0xfe) * 2 | local_3da & 0xfe00) * 4 + 0x8a03e4;
      do {
        local_3e0 = (ushort)piVar29[1] & 0xfffe;
        frame_3a0.local_3a0 = local_3e0 << 8;
        frame_3a0.local_39e = (ushort)piVar29[1] & 0xfe00;
        cVar21 = guard_cell_valid(&frame_3a0.local_3a0);
        if (cVar21 == '\0') {
          bVar9 = false;
          *(uint *)*piVar29 = *(uint *)*piVar29 | 0x40;
        }
        piVar29 = piVar29 + 2;
      } while (piVar29 < frame_3a0.local_320);
      if (!bVar9) {
        iVar30 = 0;
        do {
          switch(iVar30) {
          case 0:
            frame_3a0.local_384 = 0;
            frame_3a0.local_380 = 1;
            frame_3a0.local_37c = 2;
            break;
          case 1:
            frame_3a0.local_384 = 2;
            frame_3a0.local_380 = 3;
            frame_3a0.local_37c = 4;
            break;
          case 2:
            frame_3a0.local_384 = 6;
            frame_3a0.local_380 = 5;
            frame_3a0.local_37c = 4;
            break;
          case 3:
            frame_3a0.local_384 = 0;
            frame_3a0.local_380 = 7;
            frame_3a0.local_37c = 6;
          }
          if ((((**(byte **)(frame_3a0.local_364 + frame_3a0.local_384 * 4 + -2) & 0x40) == 0) &&
              ((**(byte **)(frame_3a0.local_364 + frame_3a0.local_380 * 4 + -2) & 0x40) == 0)) &&
             ((**(byte **)(frame_3a0.local_364 + frame_3a0.local_37c * 4 + -2) & 0x40) == 0)) {
            frame_3a0.aiStack_378[iVar30] = (int)*(short *)&poVar5->field_0x74;
          }
          else {
            frame_3a0.aiStack_378[iVar30] = 0xe0;
          }
          iVar30 = iVar30 + 1;
        } while (iVar30 < 4);
      }
      local_3cc = (int)*(short *)&poVar5->field_0x74;
      uVar25 = (uint)(short)poVar5->angle;
      frame_3a0.local_38c = (int)(0x800 / (longlong)(int)local_3d4);
      if (0 < (int)local_3d4) {
        frame_3a0.local_390 = local_3d4;
        ppVar34 = frame_3a0.local_320;
        do {
          uVar28 = uVar25 & 0x7ff;
          *(undefined1 *)&ppVar34->height = 1;
          uVar23 = poVar5->y;
          ppVar34->x = poVar5->x;
          ppVar34->y = uVar23;
          if (bVar9) {
            iVar26 = *(int *)(sine_table + uVar28 * 4) * local_3cc;
            iVar30 = *(int *)(cosine_table + uVar28 * 4) * local_3cc;
LAB_004f0246:
            iVar31 = iVar30 >> 0x10;
            iVar32 = iVar26 >> 0x10;
          }
          else {
            iVar26 = (int)uVar28 >> 9;
            local_3cc = frame_3a0.aiStack_378[iVar26];
            iVar30 = frame_3a0.aiStack_378[iVar26 + 1U & 3];
            if (iVar30 == local_3cc) {
              iVar26 = *(int *)(sine_table + uVar28 * 4) * local_3cc;
              iVar30 = *(int *)(cosine_table + uVar28 * 4) * local_3cc;
              goto LAB_004f0246;
            }
            iVar31 = (iVar30 - local_3cc) * (uVar25 & 0x1ff);
            iVar27 = ((int)(iVar31 + (iVar31 >> 0x1f & 0x1ffU)) >> 9) + local_3cc;
            iVar32 = *(int *)(sine_table + uVar28 * 4) * iVar27 >> 0x10;
            iVar31 = *(int *)(cosine_table + uVar28 * 4) * iVar27 >> 0x10;
            if (local_3cc <= iVar30) {
              iVar30 = local_3cc;
            }
            if (iVar30 == local_3cc) {
              local_3cc = iVar27;
              switch(iVar26) {
              case 0:
                if (iVar30 < iVar31) {
                  iVar31 = iVar30;
                }
                break;
              case 1:
                if (iVar30 < iVar32) {
                  iVar32 = iVar30;
                }
                break;
              case 2:
                if (iVar31 < -iVar30) {
                  iVar31 = -iVar30;
                }
                break;
              case 3:
                if (iVar32 < -iVar30) {
                  iVar32 = -iVar30;
                }
              }
            }
            else {
              local_3cc = iVar27;
              switch(iVar26) {
              case 0:
                if (iVar30 < iVar32) {
                  iVar32 = iVar30;
                }
                break;
              case 1:
                if (iVar31 < -iVar30) {
                  iVar31 = -iVar30;
                }
                break;
              case 2:
                if (iVar32 < -iVar30) {
                  iVar32 = -iVar30;
                }
                break;
              case 3:
                if (iVar30 < iVar31) {
                  iVar31 = iVar30;
                }
              }
            }
          }
          ppVar34->x = ppVar34->x + (short)iVar32;
          ppVar34->y = ppVar34->y + (short)iVar31;
          uVar25 = uVar28 + frame_3a0.local_38c;
          frame_3a0.local_390 = frame_3a0.local_390 - 1;
          ppVar34 = (T_position *)&ppVar34[1].y;
        } while (frame_3a0.local_390 != 0);
      }
      piVar29 = &frame_3a0.local_368;
      do {
        puVar8 = (uint *)*piVar29;
        piVar29 = piVar29 + 2;
        *puVar8 = *puVar8 & 0xffffffbf;
      } while (piVar29 < frame_3a0.local_320);
      for (; local_3c8 != (T_person *)0x0; local_3c8 = (T_person *)object_by_id[local_3c8->link]) {
        if (bVar35) {
          uVar28 = 0;
          ppVar34 = frame_3a0.local_320;
          uVar25 = 0xffffffff;
          local_3a8 = 0xfffffff;
          if (0 < (int)local_3d4) {
            do {
              if (((char)ppVar34->height != '\0') &&
                 (iVar30 = calc_squared_distance_toroidal((T_position *)&local_3c8->x,ppVar34),
                 iVar30 < local_3a8)) {
                uVar25 = uVar28;
                local_3a8 = iVar30;
              }
              uVar28 = uVar28 + 1;
              ppVar34 = (T_position *)&ppVar34[1].y;
            } while ((int)uVar28 < (int)local_3d4);
          }
          if ((int)uVar25 < 0) {
            uVar25 = game_state.random * 0x24a1 + 0x24df;
            game_state.random = uVar25 >> 0xd | uVar25 * 0x80000;
            uVar25 = game_state.random % local_3d4;
          }
          *(undefined1 *)((int)frame_3a0.local_320 + uVar25 * 8 + 4) = 0;
          local_3c8->guard_place = (byte)uVar25;
        }
        local_3c8->flags2 = local_3c8->flags2 | 0x200;
        puVar8 = (uint *)((int)frame_3a0.local_320 + (uint)local_3c8->guard_place * 8);
        uVar25 = (int)(short)*puVar8 - (int)(short)local_3c8->x;
        uVar28 = (int)uVar25 >> 0x1f;
        if ((0xb < (int)((uVar25 ^ uVar28) - uVar28)) ||
           (uVar25 = (int)*(short *)((int)frame_3a0.local_320 + (uint)local_3c8->guard_place * 8 + 2) -
                     (int)(short)local_3c8->y, uVar28 = (int)uVar25 >> 0x1f, bVar9 = true,
           0xb < (int)((uVar25 ^ uVar28) - uVar28))) {
          bVar9 = false;
        }
        if (!bVar9) {
          set_direct_person_destination(local_3c8,puVar8);
        }
        uVar25 = (int)(short)local_3c8->goal_x - (int)(short)local_3c8->x;
        uVar28 = (int)uVar25 >> 0x1f;
        if ((0xb < (int)((uVar25 ^ uVar28) - uVar28)) ||
           (uVar25 = (int)(short)local_3c8->goal_y - (int)(short)local_3c8->y,
           uVar28 = (int)uVar25 >> 0x1f, bVar9 = true, 0xb < (int)((uVar25 ^ uVar28) - uVar28))) {
          bVar9 = false;
        }
        if (bVar9) {
          if (((bVar10) && ((int)(char)poVar5->field_0x79 == (uint)local_3c8->guard_place)) &&
             ((local_3c8->assignment & 0x80) == 0)) {
            local_3c8->order_aux = 3;
            goto LAB_004f03de;
          }
        }
        else {
          local_3c8->order_aux = 1;
LAB_004f03de:
          pbVar2 = (byte *)((int)&local_3c8->assignment + 1);
          *pbVar2 = *pbVar2 | 1;
        }
      }
    }
  } while( true );
}
