#include "../original.h"

// 0051c4c0
/* Choose a target in an area */

ushort select_combat_target(T_object *object,char *param_2,byte *param_3)

{
  byte bVar1;
  byte bVar2;
  T_person *person;
  undefined4 uVar3;
  T_object *poVar4;
  bool bVar5;
  bool bVar6;
  bool bVar7;
  ushort uVar8;
  undefined4 *puVar9;
  undefined4 *puVar10;
  undefined4 *puVar11;
  undefined4 *puVar12;
  undefined4 *puVar13;
  undefined4 *puVar14;
  undefined4 *puVar15;
  undefined4 *puVar16;
  byte bVar17;
  char cVar18;
  uint uVar19;
  int iVar20;
  byte bVar21;
  int iVar22;
  uint uVar23;
  undefined1 *puVar24;
  T_object *poVar25;
  uint uVar26;
  undefined4 *puVar27;
  undefined4 *puVar28;
  undefined4 *puVar29;
  undefined4 *puVar30;
  int *piVar31;
  undefined4 *puVar32;
  int iVar33;
  int nearest;                // distance of the first target, before the list changes
  bool bVar34;
  ushort local_356;
  char local_354;
  char cStack_353;
  undefined2 local_352;
  T_object *local_350;
  undefined4 *local_34c;
  undefined4 *local_348;
  int local_344;
  undefined4 *local_338;
  struct __attribute__((packed)) { int local_32c; undefined4 * local_328; undefined4 * local_324; undefined4 * local_320; undefined4 * local_31c; undefined4 * local_318; char gap_300[20]; undefined4 local_300; int local_2fc[2]; undefined1 local_2f4[756]; } frame_32c;

  local_338 = (undefined4 *)0x0;
  local_356 = 0;
  local_34c = (undefined4 *)0x0;
  local_348 = (undefined4 *)0x0;
  local_350 = (T_object *)0x0;
  bVar1 = object->tribe;
  bVar5 = false;
  bVar6 = false;
  bVar7 = false;
  if ((*param_2 == '\x13') || ((param_2[1] & 2U) != 0)) {
    bVar6 = true;
  }
  if ((*param_2 == '\x13') || ((param_2[1] & 0x10U) != 0)) {
    bVar7 = true;
  }
  *param_3 = 0;
  piVar31 = &frame_32c.local_32c;
  for (iVar22 = 0xcb; iVar22 != 0; iVar22 = iVar22 + -1) {
    *piVar31 = 0;
    piVar31 = piVar31 + 1;
  }
  cStack_353 = (char)((ushort)*(undefined2 *)(param_2 + 6) >> 8);
  cStack_353 = cStack_353 - param_2[9];
  local_354 = (char)*(undefined2 *)(param_2 + 6);
  bVar2 = param_2[8];
  iVar22 = (byte)param_2[9] + 1;
  local_344 = frame_32c.local_32c;
  while ((iVar22 != 0 && (!bVar5))) {
    bVar5 = false;
    iVar33 = bVar2 + 1;
    uVar8 = CONCAT11(cStack_353,local_354 - bVar2);
    while ((PART(local_352,1,1) = (char)(uVar8 >> 8), iVar33 != 0 && (!bVar5))) {
      uVar19 = (uVar8 & 0xfe) * 2 | uVar8 & 0xfe00;
      person = (T_person *)object_by_id[(short)(&game_state.cells[0].first_object)[uVar19 * 2]];
      frame_32c.local_32c = local_344;
      while ((person != (T_person *)0x0 && (!bVar5))) {
        if ((person->class == 10) && (person->model == 8)) {
LAB_0051c734:
          frame_32c.local_2fc[frame_32c.local_32c * 3] = (int)person;
          frame_32c.local_32c = frame_32c.local_32c + 1;
          bVar5 = 0x3f < frame_32c.local_32c;
        }
        else if ((person->class == 1) && ((person->flags2 & 0x800000) == 0)) {
          bVar34 = false;
          if ((person->fight != 0) && (object_by_id[(short)person->fight]->model != 9)) {
            bVar34 = true;
          }
          if ((((!bVar34) && (person->vehicle == 0)) && (person->state != 0x17)) &&
             ((person_state_types[person->state].flags & 0x400) == 0)) {
            bVar34 = true;
            if ((person->life < 1) || ((person->flags2 & 0x10000) != 0)) {
LAB_0051c71a:
              bVar34 = false;
            }
            else {
              bVar21 = object->tribe;
              if ((bVar21 == 0xff) ||
                 ((bVar17 = person->tribe, bVar17 == 0xff || (bVar21 == bVar17)))) {
                bVar17 = 1;
              }
              else {
                bVar17 = game_state.alliances[(char)bVar21] & '\x01' << (bVar17 & 0x1f);
              }
              if ((((bVar17 != 0) || (bVar21 == person->tribe)) || (person->tribe == 0xff)) ||
                 (((iVar20 = spy_shows_tribe(person,(int)(char)bVar21), iVar20 != 0 ||
                   (iVar20 = spy_shows_tribe((T_person *)object,(int)person->tribe), iVar20 != 0)) ||
                  ((person->flags4 & 0x1000) != 0)))) goto LAB_0051c71a;
              bVar21 = object->model;
              if (bVar21 == 4) {
                if (((((byte)game_state.game_flags & 2) != 0) || (person->model == 4)) ||
                   (person->model == 7)) goto LAB_0051c71f;
                goto LAB_0051c71a;
              }
              if (bVar21 == 6) {
                if ((((byte)game_state.game_flags & 2) != 0) && (person->model == 7))
                goto LAB_0051c71a;
              }
              else if ((bVar21 != 8) && (person->model == 8)) goto LAB_0051c71a;
            }
LAB_0051c71f:
            if ((bVar34) && ((person->flags4 & 0x400) == 0)) goto LAB_0051c734;
          }
        }
        person = (T_person *)object_by_id[person->cell_next];
      }
      if ((bVar6) && (!bVar5)) {
        if ((bVar1 == 0xff) ||
           ((bVar21 = ((&game_state.cells[0].site_and_towers)[uVar19 * 4] & 0xf) - 1, bVar21 == 0xff
            || (bVar21 == bVar1)))) {
          bVar21 = 1;
        }
        else {
          bVar21 = game_state.alliances[(char)bVar1] & '\x01' << (bVar21 & 0x1f);
        }
        if (bVar21 == 0) {
          uVar26 = (&game_state.cells[0].flags)[uVar19];
          uVar23 = uVar26 & 0x200;
          if (((uVar23 != 0) || ((uVar26 & 0x400) != 0)) &&
             ((poVar25 = object_by_id[(&game_state.cells[0].building)[uVar19 * 2] & 0x3ff],
              uVar23 != 0 || (cVar18 = may_attack_plan(poVar25,object), cVar18 != '\0')))) {
            puVar32 = &frame_32c.local_300;
            bVar34 = false;
            for (iVar20 = frame_32c.local_32c; iVar20 != 0; iVar20 = iVar20 + -1) {
              if (bVar34) goto LAB_0051c860;
              bVar34 = (T_object *)puVar32[1] == poVar25;
              puVar32 = puVar32 + 3;
            }
            if ((!bVar34) &&
               (((poVar25->class != 2 || (poVar25->model != 10)) ||
                (game_state.tribes[object->tribe].player_type != 1)))) {
              frame_32c.local_2fc[frame_32c.local_32c * 3] = (int)poVar25;
              frame_32c.local_32c = frame_32c.local_32c + 1;
              bVar5 = 0x3f < frame_32c.local_32c;
            }
          }
        }
      }
LAB_0051c860:
      PART(local_352,0,1) = (char)uVar8;
      local_352 = CONCAT11(PART(local_352,1,1),(char)local_352 + '\x02');
      iVar33 = iVar33 + -1;
      uVar8 = local_352;
      local_344 = frame_32c.local_32c;
    }
    iVar22 = iVar22 + -1;
    cStack_353 = PART(local_352,1,1) + '\x02';
  }
  if (local_344 != 0) {
    puVar32 = &frame_32c.local_300;
    frame_32c.local_32c = local_344;
    do {
      iVar22 = calc_distance_toroidal((short *)&object->x,(short *)(puVar32[1] + 0x3d));
      local_344 = local_344 + -1;
      puVar32[2] = iVar22;
      puVar32 = puVar32 + 3;
    } while (local_344 != 0);
    do {
      iVar22 = 1;
      puVar24 = frame_32c.local_2f4;
      bVar5 = true;
      bVar6 = true;
      if (1 < frame_32c.local_32c) {
        do {
          bVar5 = bVar6;
          uVar19 = *(uint *)(puVar24 + 8);
          if (uVar19 < *(uint *)(puVar24 + -4)) {
            bVar5 = false;
            *(uint *)(puVar24 + 8) = *(uint *)(puVar24 + -4);
            *(uint *)(puVar24 + -4) = uVar19;
            uVar3 = *(undefined4 *)(puVar24 + 4);
            *(undefined4 *)(puVar24 + 4) = *(undefined4 *)(puVar24 + -8);
            *(undefined4 *)(puVar24 + -8) = uVar3;
          }
          iVar22 = iVar22 + 1;
          puVar24 = puVar24 + 0xc;
          bVar6 = bVar5;
        } while (iVar22 < frame_32c.local_32c);
      }
    } while (!bVar5);
    puVar32 = &frame_32c.local_300;
    nearest = frame_32c.local_2fc[1];
    for (iVar22 = frame_32c.local_32c; iVar22 != 0; iVar22 = iVar22 + -1) {
      puVar32[2] = (uint)(puVar32[2] - nearest) >> 9;
      puVar32 = puVar32 + 3;
    }
    puVar32 = &frame_32c.local_300;
    puVar28 = (undefined4 *)0x0;
    puVar30 = (undefined4 *)0x0;
    puVar9 = local_338;
    for (iVar22 = frame_32c.local_32c; iVar22 != 0; iVar22 = iVar22 + -1) {
      *puVar32 = 0;
      puVar27 = puVar28;
      puVar29 = puVar30;
      puVar10 = local_34c;
      puVar11 = local_348;
      local_338 = puVar9;
      puVar12 = frame_32c.local_328;
      puVar13 = frame_32c.local_324;
      puVar14 = frame_32c.local_320;
      puVar15 = frame_32c.local_31c;
      puVar16 = frame_32c.local_318;
      switch(*(undefined1 *)(puVar32[1] + 0x2a)) {
      case 1:
        puVar29 = puVar32;
        puVar14 = puVar32;
        if (puVar30 != (undefined4 *)0x0) {
          *puVar30 = puVar32;
          puVar14 = frame_32c.local_320;
        }
        break;
      case 2:
        puVar10 = puVar32;
        puVar15 = puVar32;
        if (local_34c != (undefined4 *)0x0) {
          *local_34c = puVar32;
          puVar15 = frame_32c.local_31c;
        }
        break;
      case 9:
        puVar11 = puVar32;
        puVar16 = puVar32;
        if (local_348 != (undefined4 *)0x0) {
          *local_348 = puVar32;
          puVar16 = frame_32c.local_318;
        }
        break;
      case 10:
        cVar18 = available_fight_slot(puVar32[1],object);
        puVar12 = frame_32c.local_328;
        puVar13 = frame_32c.local_324;
        puVar14 = frame_32c.local_320;
        puVar15 = frame_32c.local_31c;
        puVar16 = frame_32c.local_318;
        if (cVar18 == '\0') {
          local_338 = puVar32;
          puVar13 = puVar32;
          if (puVar9 != (undefined4 *)0x0) {
            *puVar9 = puVar32;
            puVar13 = frame_32c.local_324;
          }
        }
        else {
          puVar27 = puVar32;
          puVar12 = puVar32;
          if (puVar28 != (undefined4 *)0x0) {
            *puVar28 = puVar32;
            puVar12 = frame_32c.local_328;
          }
        }
      }
      frame_32c.local_318 = puVar16;
      frame_32c.local_31c = puVar15;
      frame_32c.local_320 = puVar14;
      frame_32c.local_324 = puVar13;
      frame_32c.local_328 = puVar12;
      local_348 = puVar11;
      local_34c = puVar10;
      puVar32 = puVar32 + 3;
      puVar28 = puVar27;
      puVar30 = puVar29;
      puVar9 = local_338;
    }
    if (((frame_32c.local_328 == (undefined4 *)0x0) && (frame_32c.local_320 == (undefined4 *)0x0)) &&
       ((frame_32c.local_31c == (undefined4 *)0x0 && (frame_32c.local_318 == (undefined4 *)0x0)))) {
      if (frame_32c.local_324 != (undefined4 *)0x0) {
        bVar5 = false;
        puVar32 = frame_32c.local_324;
        do {
          if (puVar32 == (undefined4 *)0x0) break;
          if ((person_types[object->model].flags & 0x40) == 0) {
            uVar19 = *(uint *)(puVar32[1] + 0x10) & 0x100000;
          }
          else {
            uVar19 = *(uint *)(puVar32[1] + 0x10) & 0x200000;
          }
          if (uVar19 == 0) {
            bVar5 = true;
          }
          else {
            puVar32 = (undefined4 *)*puVar32;
          }
        } while (!bVar5);
        if (bVar5) {
          local_350 = (T_object *)puVar32[1];
        }
        else if (bVar7) {
          local_350 = (T_object *)frame_32c.local_324[1];
        }
        if (local_350 != (T_object *)0x0) {
          poVar25 = (T_object *)0x0;
          if (((*(ushort *)&local_350->field_0x6c != 0) &&
              (poVar4 = object_by_id[*(ushort *)&local_350->field_0x6c], (poVar4->flags2 & 1) == 0))
             && (poVar4->class != 0)) {
            poVar25 = poVar4;
          }
          if (poVar25 != (T_object *)0x0) {
            if ((uint)local_350->reaction_timer <
                (uint)person_types[poVar25->model].fight_damage / (uint)person_types[2].fight_damage
                + 4) {
              local_350->reaction_duration = 0x20;
              local_350->reaction_timer = local_350->reaction_timer + 1;
            }
            else {
              local_350->flags4 = local_350->flags4 | 0x100000;
            }
          }
          local_356 = local_350->id;
          *param_3 = 1;
        }
      }
    }
    else {
      iVar33 = 0;
      iVar22 = 0;
      do {
        if (iVar22 != 0) goto LAB_0051cd11;
        uVar19 = 0;
        puVar28 = frame_32c.local_328;
        puVar30 = frame_32c.local_320;
        local_34c = frame_32c.local_31c;
        local_348 = frame_32c.local_318;
        do {
          if (((puVar28 == (undefined4 *)0x0) && (puVar30 == (undefined4 *)0x0)) &&
             ((local_34c == (undefined4 *)0x0 && (local_348 == (undefined4 *)0x0)))) break;
          if (iVar22 == 0) {
            do {
              if ((puVar28 == (undefined4 *)0x0) || (uVar19 < (uint)puVar28[2])) break;
              if (iVar33 == 0) {
                if ((person_types[object->model].flags & 0x40) == 0) {
                  uVar26 = *(uint *)(puVar28[1] + 0x10) & 0x100000;
                }
                else {
                  uVar26 = *(uint *)(puVar28[1] + 0x10) & 0x200000;
                }
                if (uVar26 == 0) goto LAB_0051cbc8;
                puVar28 = (undefined4 *)*puVar28;
              }
              else {
LAB_0051cbc8:
                iVar22 = 1;
              }
            } while (iVar22 == 0);
            if (iVar22 != 0) goto joined_r0x0051cc93;
            do {
              if ((puVar30 == (undefined4 *)0x0) || (uVar19 < (uint)puVar30[2])) break;
              if (iVar33 == 0) {
                if ((person_types[object->model].flags & 0x40) == 0) {
                  uVar26 = *(uint *)(puVar30[1] + 0x10) & 0x100000;
                }
                else {
                  uVar26 = *(uint *)(puVar30[1] + 0x10) & 0x200000;
                }
                if (uVar26 == 0) goto LAB_0051cc1f;
                puVar30 = (undefined4 *)*puVar30;
              }
              else {
LAB_0051cc1f:
                iVar22 = 2;
              }
            } while (iVar22 == 0);
          }
          if (iVar22 == 0) {
            do {
              if ((local_34c == (undefined4 *)0x0) || (uVar19 < (uint)local_34c[2])) break;
              if (iVar33 == 0) {
                if ((person_types[object->model].flags & 0x40) == 0) {
                  uVar26 = *(uint *)(local_34c[1] + 0x10) & 0x100000;
                }
                else {
                  uVar26 = *(uint *)(local_34c[1] + 0x10) & 0x200000;
                }
                if (uVar26 == 0) goto LAB_0051cc88;
                local_34c = (undefined4 *)*local_34c;
              }
              else {
LAB_0051cc88:
                iVar22 = 3;
              }
            } while (iVar22 == 0);
joined_r0x0051cc93:
            do {
              if (((iVar22 != 0) || (local_348 == (undefined4 *)0x0)) ||
                 (uVar19 < (uint)local_348[2])) break;
              if (iVar33 == 0) {
                if ((person_types[object->model].flags & 0x40) == 0) {
                  uVar26 = *(uint *)(local_348[1] + 0x10) & 0x100000;
                }
                else {
                  uVar26 = *(uint *)(local_348[1] + 0x10) & 0x200000;
                }
                if (uVar26 == 0) goto LAB_0051cced;
                local_348 = (undefined4 *)*local_348;
              }
              else {
LAB_0051cced:
                iVar22 = 4;
              }
            } while( true );
          }
          uVar19 = uVar19 + 1;
        } while (iVar22 == 0);
        iVar33 = iVar33 + 1;
      } while (iVar33 < 2);
      if (iVar22 != 0) {
LAB_0051cd11:
        switch(iVar22) {
        case 1:
          local_350 = (T_object *)puVar28[1];
          *param_3 = 1;
          break;
        case 2:
          local_350 = (T_object *)puVar30[1];
          *param_3 = 2;
          break;
        case 3:
          local_350 = (T_object *)local_34c[1];
          *param_3 = 3;
          break;
        case 4:
          local_350 = (T_object *)local_348[1];
          *param_3 = 4;
        }
        if (iVar22 == 1) {
          poVar25 = (T_object *)0x0;
          if (((*(ushort *)&local_350->field_0x6c != 0) &&
              (poVar4 = object_by_id[*(ushort *)&local_350->field_0x6c], (poVar4->flags2 & 1) == 0))
             && (poVar4->class != 0)) {
            poVar25 = poVar4;
          }
          if (poVar25 != (T_object *)0x0) {
            if ((uint)local_350->reaction_timer <
                (uint)person_types[poVar25->model].fight_damage / (uint)person_types[2].fight_damage
                + 4) {
              local_350->reaction_duration = 0x20;
              local_350->reaction_timer = local_350->reaction_timer + 1;
            }
            else {
              local_350->flags4 = local_350->flags4 | 0x100000;
            }
          }
        }
        else {
          reserve_combat_target(local_350,object);
        }
        local_356 = local_350->id;
      }
    }
  }
  return local_356;
}
