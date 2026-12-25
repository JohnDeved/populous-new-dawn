#include "../original.h"

// 0051d0b0
/* WARNING: Removing unreachable block (ram,0x0051d80b) */
/* Choose a target for a Firewarrior */

undefined4 __cdecl
select_firewarrior_target(T_object *object,char *param_2,byte *param_3,byte param_4)

{
  uint uVar1;
  byte bVar2;
  byte bVar3;
  T_person *person;
  T_object *poVar4;
  bool bVar5;
  ushort uVar6;
  bool bVar7;
  bool bVar8;
  bool bVar9;
  bool bVar10;
  bool bVar11;
  undefined4 *puVar12;
  undefined4 *puVar13;
  undefined4 *puVar14;
  undefined4 *puVar15;
  undefined4 *puVar16;
  undefined4 *puVar17;
  undefined4 *puVar18;
  undefined4 *puVar19;
  undefined4 *puVar20;
  undefined4 *puVar21;
  undefined4 *puVar22;
  undefined4 *puVar23;
  undefined4 *puVar24;
  undefined4 *puVar25;
  undefined4 *puVar26;
  undefined4 *puVar27;
  bool bVar28;
  char cVar29;
  undefined4 uVar30;
  uint uVar31;
  uint uVar32;
  int iVar33;
  uint uVar34;
  T_object *poVar35;
  undefined4 *puVar36;
  undefined2 extraout_var;
  undefined2 uVar37;
  byte bVar38;
  int iVar39;
  byte bVar40;
  undefined1 *puVar41;
  uint *puVar42;
  ushort local_372;
  char local_370;
  char cStack_36f;
  undefined2 local_36e;
  int local_36c;
  T_object *local_368;
  undefined4 *local_364;
  undefined4 *local_360;
  undefined4 *local_35c;
  undefined4 *local_358;
  undefined4 *local_354;
  undefined4 *local_350;
  undefined4 *local_34c;
  undefined4 *local_348;
  struct __attribute__((packed)) { uint local_32c[3]; undefined4 * local_320; undefined4 * local_31c; undefined4 * local_318; undefined4 * local_314; undefined4 * local_310; undefined4 * local_30c; undefined4 * local_308; undefined4 * local_304; undefined4 local_300; int local_2fc[2]; undefined1 local_2f4[756]; } frame_32c;

  bVar5 = false;
  local_350 = (undefined4 *)0x0;
  local_34c = (undefined4 *)0x0;
  local_348 = (undefined4 *)0x0;
  local_354 = (undefined4 *)0x0;
  local_358 = (undefined4 *)0x0;
  local_35c = (undefined4 *)0x0;
  local_360 = (undefined4 *)0x0;
  local_372 = 0;
  local_364 = (undefined4 *)0x0;
  local_368 = (T_object *)0x0;
  local_36c = 0;
  bVar9 = false;
  bVar10 = false;
  bVar28 = false;
  bVar8 = false;
  bVar2 = object->tribe;
  bVar11 = false;
  *param_3 = 0;
  puVar42 = frame_32c.local_32c;
  for (iVar39 = 0xcb; iVar39 != 0; iVar39 = iVar39 + -1) {
    *puVar42 = 0;
    puVar42 = puVar42 + 1;
  }
  if (object->model == 6) {
    bVar28 = true;
    if ((*param_2 == '\x13') || ((param_2[1] & 2U) != 0)) {
      bVar9 = true;
    }
    if ((param_4 & 1) != 0) {
      bVar11 = true;
    }
  }
  else if (object->model == 8) {
    bVar8 = true;
    bVar10 = true;
  }
  bVar3 = param_2[8];
  uVar30 = CONCAT31((int3)((uint)param_2 >> 8),bVar3);
  uVar37 = (undefined2)((uint)param_2 >> 0x10);
  local_370 = (char)*(undefined2 *)(param_2 + 6);
  cStack_36f = (char)((ushort)*(undefined2 *)(param_2 + 6) >> 8);
  cStack_36f = cStack_36f - param_2[9];
  iVar39 = (byte)param_2[9] + 1;
  uVar34 = frame_32c.local_32c[0];
  while ((iVar39 != 0 && (uVar37 = (undefined2)((uint)uVar30 >> 0x10), !bVar5))) {
    bVar5 = false;
    uVar1 = bVar3 + 1;
    uVar32 = bVar3 + 1;
    uVar6 = CONCAT11(cStack_36f,local_370 - bVar3);
    while ((PART(local_36e,1,1) = (char)(uVar6 >> 8), uVar1 != 0 && (!bVar5))) {
      uVar31 = (uVar6 & 0xfe) * 2 | uVar6 & 0xfe00;
      uVar32 = (uint)(short)(&game_state.cells[0].first_object)[uVar31 * 2];
      person = (T_person *)object_by_id[uVar32];
      frame_32c.local_32c[0] = uVar34;
      while ((person != (T_person *)0x0 && (!bVar5))) {
        if (person->class == 1) {
          if ((person->flags2 & 0x800000) == 0) {
            if (person->state == 0x17) goto LAB_0051d43c;
            bVar7 = true;
            if ((person->life < 1) || ((person->flags2 & 0x10000) != 0)) {
LAB_0051d30a:
              bVar7 = false;
            }
            else {
              bVar38 = object->tribe;
              if ((bVar38 == 0xff) ||
                 ((bVar40 = person->tribe, bVar40 == 0xff || (bVar38 == bVar40)))) {
                bVar40 = 1;
              }
              else {
                bVar40 = game_state.alliances[(char)bVar38] & '\x01' << (bVar40 & 0x1f);
              }
              if (((((bVar40 != 0) || (bVar38 == person->tribe)) || (person->tribe == 0xff)) ||
                  ((iVar33 = spy_shows_tribe(person,(int)(char)bVar38), iVar33 != 0 ||
                   (iVar33 = spy_shows_tribe((T_person *)object,(int)person->tribe), iVar33 != 0))))
                 || ((person->flags4 & 0x1000) != 0)) goto LAB_0051d30a;
              bVar38 = object->model;
              if (bVar38 == 4) {
                if ((((game_state.game_flags & 2) != 0) || (person->model == 4)) ||
                   (person->model == 7)) goto LAB_0051d30f;
                goto LAB_0051d30a;
              }
              if (bVar38 == 6) {
                if (((game_state.game_flags & 2) != 0) && (person->model == 7)) goto LAB_0051d30a;
              }
              else if ((bVar38 != 8) && (person->model == 8)) goto LAB_0051d30a;
            }
LAB_0051d30f:
            if ((!bVar7) ||
               ((bVar28 && (cVar29 = firewarrior_can_shoot(object,person,0), cVar29 == '\0'))))
            goto LAB_0051d43c;
          }
          else {
            if ((!bVar8) ||
               (poVar35 = building_at_person((T_object *)person,'\x04'), poVar35 == (T_object *)0x0))
            goto LAB_0051d43c;
            bVar7 = true;
            if ((person->life < 1) || ((person->flags2 & 0x10000) != 0)) {
LAB_0051d416:
              bVar7 = false;
            }
            else {
              bVar38 = object->tribe;
              if (((bVar38 == 0xff) || (bVar40 = person->tribe, bVar40 == 0xff)) ||
                 (bVar38 == bVar40)) {
                bVar40 = 1;
              }
              else {
                bVar40 = game_state.alliances[(char)bVar38] & '\x01' << (bVar40 & 0x1f);
              }
              if ((((bVar40 != 0) || (bVar38 == person->tribe)) ||
                  ((person->tribe == 0xff ||
                   ((iVar33 = spy_shows_tribe(person,(int)(char)bVar38), iVar33 != 0 ||
                    (iVar33 = spy_shows_tribe((T_person *)object,(int)person->tribe), iVar33 != 0)))))
                  ) || ((person->flags4 & 0x1000) != 0)) goto LAB_0051d416;
              bVar38 = object->model;
              if (bVar38 == 4) {
                if ((((game_state.game_flags & 2) != 0) || (person->model == 4)) ||
                   (person->model == 7)) goto LAB_0051d41b;
                goto LAB_0051d416;
              }
              if (bVar38 == 6) {
                if (((game_state.game_flags & 2) != 0) && (person->model == 7)) goto LAB_0051d416;
              }
              else if ((bVar38 != 8) && (person->model == 8)) goto LAB_0051d416;
            }
LAB_0051d41b:
            if (!bVar7) goto LAB_0051d43c;
          }
          frame_32c.local_2fc[frame_32c.local_32c[0] * 3] = (int)person;
          frame_32c.local_32c[0] = frame_32c.local_32c[0] + 1;
          bVar5 = 0x3f < (int)frame_32c.local_32c[0];
        }
LAB_0051d43c:
        uVar32 = (uint)person->cell_next;
        person = (T_person *)object_by_id[uVar32];
      }
      if (((bVar9) || (bVar10)) && (!bVar5)) {
        if (((bVar2 == 0xff) ||
            (bVar38 = ((&game_state.cells[0].site_and_towers)[uVar31 * 4] & 0xf) - 1, bVar38 == 0xff
            )) || (bVar38 == bVar2)) {
          uVar32 = CONCAT31((int3)(uVar32 >> 8),1);
        }
        else {
          uVar32 = (uint)(game_state.alliances[(char)bVar2] & '\x01' << (bVar38 & 0x1f));
        }
        if ((char)uVar32 == '\0') {
          uVar32 = (&game_state.cells[0].flags)[uVar31];
          if (((uVar32 & 0x200) != 0) || ((bVar9 && ((uVar32 & 0x400) != 0)))) {
            uVar34 = (&game_state.cells[0].building)[uVar31 * 2] & 0x3ff;
            poVar35 = object_by_id[uVar34];
            if ((((uVar32 & 0x200) != 0) ||
                (uVar34 = may_attack_plan(poVar35,object), uVar32 = uVar34, (char)uVar34 != '\0'))
               && ((!bVar28 ||
                   (uVar34 = firewarrior_can_shoot(object,poVar35,0), uVar32 = uVar34,
                   (char)uVar34 != '\0')))) {
              puVar36 = &frame_32c.local_300;
              uVar32 = uVar34 & 0xffffff00;
              for (uVar34 = frame_32c.local_32c[0]; uVar34 != 0; uVar34 = uVar34 - 1) {
                if ((char)uVar32 != '\0') goto LAB_0051d589;
                uVar32 = CONCAT31((int3)((uint)(puVar36[1] - (int)poVar35) >> 8),
                                  puVar36[1] - (int)poVar35 == 0);
                puVar36 = puVar36 + 3;
              }
              if ((((char)uVar32 == '\0') &&
                  (((poVar35->class != 2 || (poVar35->model != 10)) ||
                   (uVar32 = object->tribe * 0xb, game_state.tribes[object->tribe].player_type != 1)
                   ))) && ((poVar35->field_0xa6 != '\0' || (bVar9)))) {
                frame_32c.local_2fc[frame_32c.local_32c[0] * 3] = (int)poVar35;
                bVar5 = 0x3f < (int)(frame_32c.local_32c[0] + 1);
                uVar32 = frame_32c.local_32c[0];
                frame_32c.local_32c[0] = frame_32c.local_32c[0] + 1;
              }
            }
          }
        }
      }
LAB_0051d589:
      PART(local_36e,0,1) = (char)uVar6;
      local_36e = CONCAT11(PART(local_36e,1,1),(char)local_36e + '\x02');
      uVar1 = uVar1 - 1;
      uVar6 = local_36e;
      uVar34 = frame_32c.local_32c[0];
    }
    uVar30 = CONCAT31((int3)(uVar32 >> 8),local_370 - bVar3);
    uVar37 = (undefined2)(uVar32 >> 0x10);
    iVar39 = iVar39 + -1;
    cStack_36f = PART(local_36e,1,1) + '\x02';
  }
  if (uVar34 == 0) goto LAB_0051dc83;
  puVar36 = &frame_32c.local_300;
  frame_32c.local_32c[0] = uVar34;
  do {
    uVar34 = uVar34 - 1;
    poVar35 = (T_object *)calc_distance_toroidal((short *)&object->x,(short *)(puVar36[1] + 0x3d));
    puVar36[2] = poVar35;
    puVar36 = puVar36 + 3;
  } while (uVar34 != 0);
  do {
    iVar39 = 1;
    puVar41 = frame_32c.local_2f4;
    bVar5 = true;
    bVar28 = true;
    if (1 < (int)frame_32c.local_32c[0]) {
      do {
        bVar5 = bVar28;
        poVar35 = *(T_object **)(puVar41 + -4);
        poVar4 = *(T_object **)(puVar41 + 8);
        if (poVar4 < poVar35) {
          *(T_object **)(puVar41 + 8) = poVar35;
          *(T_object **)(puVar41 + -4) = poVar4;
          poVar35 = *(T_object **)(puVar41 + 4);
          *(undefined4 *)(puVar41 + 4) = *(undefined4 *)(puVar41 + -8);
          bVar5 = false;
          *(T_object **)(puVar41 + -8) = poVar35;
        }
        iVar39 = iVar39 + 1;
        puVar41 = puVar41 + 0xc;
        bVar28 = bVar5;
      } while (iVar39 < (int)frame_32c.local_32c[0]);
    }
  } while (!bVar5);
  uVar34 = frame_32c.local_32c[0];
  for (puVar36 = &frame_32c.local_300;
      (uVar34 != 0 && (uVar37 = (undefined2)((uint)poVar35 >> 0x10), (uint)puVar36[2] < 0x481));
      puVar36 = puVar36 + 3) {
    if (local_36c != 0) goto LAB_0051dbe7;
    poVar35 = (T_object *)puVar36[1];
    if (poVar35->class == 1) {
      local_36c = 6;
      local_368 = poVar35;
    }
    uVar34 = uVar34 - 1;
  }
  if (local_36c == 0) {
    puVar36 = &frame_32c.local_300;
    puVar12 = local_350;
    puVar13 = local_34c;
    puVar14 = local_348;
    puVar15 = local_354;
    puVar16 = local_358;
    puVar17 = local_35c;
    puVar18 = local_360;
    puVar19 = local_364;
    puVar20 = frame_32c.local_320;
    puVar21 = frame_32c.local_31c;
    puVar22 = frame_32c.local_318;
    puVar23 = frame_32c.local_314;
    puVar24 = frame_32c.local_310;
    puVar25 = frame_32c.local_30c;
    puVar26 = frame_32c.local_308;
    puVar27 = frame_32c.local_304;
    for (uVar34 = frame_32c.local_32c[0]; local_348 = puVar14, local_364 = puVar19, local_360 = puVar18,
        local_35c = puVar17, local_358 = puVar16, local_354 = puVar15, local_350 = puVar12,
        local_34c = puVar13, frame_32c.local_320 = puVar20, frame_32c.local_31c = puVar21, frame_32c.local_318 = puVar22,
        frame_32c.local_314 = puVar23, frame_32c.local_310 = puVar24, frame_32c.local_30c = puVar25, frame_32c.local_308 = puVar26,
        frame_32c.local_304 = puVar27, uVar34 != 0; uVar34 = uVar34 - 1) {
      *puVar36 = 0;
      iVar39 = puVar36[1];
      cVar29 = *(char *)(iVar39 + 0x2a);
      if (cVar29 == '\x01') {
        cVar29 = *(char *)(iVar39 + 0x2b);
        if (cVar29 == '\x06') {
          local_35c = puVar36;
          frame_32c.local_30c = puVar36;
          if (puVar17 != (undefined4 *)0x0) {
            *puVar17 = puVar36;
            frame_32c.local_30c = puVar25;
          }
        }
        else if (cVar29 == '\a') {
          local_360 = puVar36;
          frame_32c.local_308 = puVar36;
          if (puVar18 != (undefined4 *)0x0) {
            *puVar18 = puVar36;
            frame_32c.local_308 = puVar26;
          }
        }
        else if (cVar29 == '\b') {
          local_364 = puVar36;
          frame_32c.local_304 = puVar36;
          if (puVar19 != (undefined4 *)0x0) {
            *puVar19 = puVar36;
            frame_32c.local_304 = puVar27;
          }
        }
        else if (*(short *)(iVar39 + 0x9f) == 0) {
          local_350 = puVar36;
          frame_32c.local_320 = puVar36;
          if (puVar12 != (undefined4 *)0x0) {
            *puVar12 = puVar36;
            frame_32c.local_320 = puVar20;
          }
        }
        else if ((*(uint *)(iVar39 + 0x10) & 0x2000000) == 0) {
          local_354 = puVar36;
          frame_32c.local_314 = puVar36;
          if (puVar15 != (undefined4 *)0x0) {
            *puVar15 = puVar36;
            frame_32c.local_314 = puVar23;
          }
        }
        else {
          local_358 = puVar36;
          frame_32c.local_310 = puVar36;
          if (puVar16 != (undefined4 *)0x0) {
            *puVar16 = puVar36;
            frame_32c.local_310 = puVar24;
          }
        }
      }
      else if (cVar29 == '\x02') {
        local_34c = puVar36;
        frame_32c.local_31c = puVar36;
        if (puVar13 != (undefined4 *)0x0) {
          *puVar13 = puVar36;
          frame_32c.local_31c = puVar21;
        }
      }
      else if ((cVar29 == '\t') &&
              (local_348 = puVar36, frame_32c.local_318 = puVar36, puVar14 != (undefined4 *)0x0)) {
        *puVar14 = puVar36;
        frame_32c.local_318 = puVar22;
      }
      puVar36 = puVar36 + 3;
      puVar12 = local_350;
      puVar13 = local_34c;
      puVar14 = local_348;
      puVar15 = local_354;
      puVar16 = local_358;
      puVar17 = local_35c;
      puVar18 = local_360;
      puVar19 = local_364;
      puVar20 = frame_32c.local_320;
      puVar21 = frame_32c.local_31c;
      puVar22 = frame_32c.local_318;
      puVar23 = frame_32c.local_314;
      puVar24 = frame_32c.local_310;
      puVar25 = frame_32c.local_30c;
      puVar26 = frame_32c.local_308;
      puVar27 = frame_32c.local_304;
    }
    if (bVar11) {
      frame_32c.local_310 = (undefined4 *)0x0;
      frame_32c.local_314 = (undefined4 *)0x0;
      frame_32c.local_320 = (undefined4 *)0x0;
      frame_32c.local_31c = (undefined4 *)0x0;
      frame_32c.local_318 = (undefined4 *)0x0;
    }
    iVar39 = 0;
    local_36c = 0;
    do {
      if (local_36c != 0) goto LAB_0051dbf2;
      local_358 = frame_32c.local_310;
      local_354 = frame_32c.local_314;
      local_350 = frame_32c.local_320;
      local_34c = frame_32c.local_31c;
      local_348 = frame_32c.local_318;
      puVar36 = frame_32c.local_318;
      local_364 = puVar27;
      do {
        if (local_364 == (undefined4 *)0x0) break;
        if (iVar39 == 0) {
          if ((person_types[object->model].flags & 0x40) == 0) {
            uVar34 = *(uint *)(local_364[1] + 0x10) & 0x100000;
          }
          else {
            uVar34 = *(uint *)(local_364[1] + 0x10) & 0x200000;
          }
          puVar36 = (undefined4 *)CONCAT31((int3)(uVar34 >> 8),uVar34 == 0);
          if (uVar34 == 0) goto LAB_0051d8de;
          puVar36 = (undefined4 *)*local_364;
          local_364 = puVar36;
        }
        else {
LAB_0051d8de:
          local_36c = 1;
        }
      } while (local_36c == 0);
      local_360 = puVar26;
      local_35c = puVar25;
      if (local_36c == 0) {
        do {
          if (local_360 == (undefined4 *)0x0) break;
          if (iVar39 == 0) {
            if ((person_types[object->model].flags & 0x40) == 0) {
              uVar34 = *(uint *)(local_360[1] + 0x10) & 0x100000;
            }
            else {
              uVar34 = *(uint *)(local_360[1] + 0x10) & 0x200000;
            }
            puVar36 = (undefined4 *)CONCAT31((int3)(uVar34 >> 8),uVar34 == 0);
            if (uVar34 == 0) goto LAB_0051d94a;
            puVar36 = (undefined4 *)*local_360;
            local_360 = puVar36;
          }
          else {
LAB_0051d94a:
            local_36c = 2;
          }
        } while (local_36c == 0);
        if (local_36c == 0) {
          do {
            if (local_35c == (undefined4 *)0x0) break;
            if (iVar39 == 0) {
              if ((person_types[object->model].flags & 0x40) == 0) {
                uVar34 = *(uint *)(local_35c[1] + 0x10) & 0x100000;
              }
              else {
                uVar34 = *(uint *)(local_35c[1] + 0x10) & 0x200000;
              }
              puVar36 = (undefined4 *)CONCAT31((int3)(uVar34 >> 8),uVar34 == 0);
              if (uVar34 == 0) goto LAB_0051d9b6;
              puVar36 = (undefined4 *)*local_35c;
              local_35c = puVar36;
            }
            else {
LAB_0051d9b6:
              local_36c = 3;
            }
          } while (local_36c == 0);
          goto LAB_0051d9c5;
        }
LAB_0051da31:
        if (local_36c == 0) {
          do {
            if (local_354 == (undefined4 *)0x0) break;
            if (iVar39 == 0) {
              if ((person_types[object->model].flags & 0x40) == 0) {
                uVar34 = *(uint *)(local_354[1] + 0x10) & 0x100000;
              }
              else {
                uVar34 = *(uint *)(local_354[1] + 0x10) & 0x200000;
              }
              puVar36 = (undefined4 *)CONCAT31((int3)(uVar34 >> 8),uVar34 == 0);
              if (uVar34 == 0) goto LAB_0051da8e;
              puVar36 = (undefined4 *)*local_354;
              local_354 = puVar36;
            }
            else {
LAB_0051da8e:
              local_36c = 5;
            }
          } while (local_36c == 0);
          goto LAB_0051da9d;
        }
LAB_0051db09:
        uVar37 = (undefined2)((uint)puVar36 >> 0x10);
        if (local_36c == 0) {
          do {
            if (local_34c == (undefined4 *)0x0) break;
            if (iVar39 == 0) {
              if ((person_types[object->model].flags & 0x40) == 0) {
                uVar34 = *(uint *)(local_34c[1] + 0x10) & 0x100000;
              }
              else {
                uVar34 = *(uint *)(local_34c[1] + 0x10) & 0x200000;
              }
              puVar36 = (undefined4 *)CONCAT31((int3)(uVar34 >> 8),uVar34 == 0);
              if (uVar34 == 0) goto LAB_0051db66;
              puVar36 = (undefined4 *)*local_34c;
              local_34c = puVar36;
            }
            else {
LAB_0051db66:
              local_36c = 7;
            }
          } while (local_36c == 0);
          goto LAB_0051db75;
        }
      }
      else {
LAB_0051d9c5:
        if (local_36c == 0) {
          do {
            if (local_358 == (undefined4 *)0x0) break;
            if (iVar39 == 0) {
              if ((person_types[object->model].flags & 0x40) == 0) {
                uVar34 = *(uint *)(local_358[1] + 0x10) & 0x100000;
              }
              else {
                uVar34 = *(uint *)(local_358[1] + 0x10) & 0x200000;
              }
              puVar36 = (undefined4 *)CONCAT31((int3)(uVar34 >> 8),uVar34 == 0);
              if (uVar34 == 0) goto LAB_0051da22;
              puVar36 = (undefined4 *)*local_358;
              local_358 = puVar36;
            }
            else {
LAB_0051da22:
              local_36c = 4;
            }
          } while (local_36c == 0);
          goto LAB_0051da31;
        }
LAB_0051da9d:
        if (local_36c == 0) {
          do {
            if (local_350 == (undefined4 *)0x0) break;
            if (iVar39 == 0) {
              if ((person_types[object->model].flags & 0x40) == 0) {
                uVar34 = *(uint *)(local_350[1] + 0x10) & 0x100000;
              }
              else {
                uVar34 = *(uint *)(local_350[1] + 0x10) & 0x200000;
              }
              puVar36 = (undefined4 *)CONCAT31((int3)(uVar34 >> 8),uVar34 == 0);
              if (uVar34 == 0) goto LAB_0051dafa;
              puVar36 = (undefined4 *)*local_350;
              local_350 = puVar36;
            }
            else {
LAB_0051dafa:
              local_36c = 6;
            }
          } while (local_36c == 0);
          goto LAB_0051db09;
        }
LAB_0051db75:
        uVar37 = (undefined2)((uint)puVar36 >> 0x10);
        while ((local_36c == 0 &&
               (uVar37 = (undefined2)((uint)puVar36 >> 0x10), local_348 != (undefined4 *)0x0))) {
          if (iVar39 == 0) {
            if ((person_types[object->model].flags & 0x40) == 0) {
              uVar34 = *(uint *)(local_348[1] + 0x10) & 0x100000;
            }
            else {
              uVar34 = *(uint *)(local_348[1] + 0x10) & 0x200000;
            }
            puVar36 = (undefined4 *)CONCAT31((int3)(uVar34 >> 8),uVar34 == 0);
            if (uVar34 == 0) goto LAB_0051dbce;
            puVar36 = (undefined4 *)*local_348;
            local_348 = puVar36;
          }
          else {
LAB_0051dbce:
            local_36c = 8;
          }
          uVar37 = (undefined2)((uint)puVar36 >> 0x10);
        }
      }
      iVar39 = iVar39 + 1;
    } while (iVar39 < 2);
LAB_0051dbe7:
    if (local_36c == 0) goto LAB_0051dc83;
  }
LAB_0051dbf2:
  if (local_36c == 7) {
    *param_3 = 3;
  }
  else if (local_36c == 8) {
    *param_3 = 4;
  }
  else {
    *param_3 = 2;
  }
  if (local_368 == (T_object *)0x0) {
    switch(local_36c) {
    case 1:
      local_348 = local_364;
      break;
    case 2:
      local_348 = local_360;
      break;
    case 3:
      local_348 = local_35c;
      break;
    case 4:
      local_348 = local_358;
      break;
    case 5:
      local_348 = local_354;
      break;
    case 6:
      local_348 = local_350;
      break;
    case 7:
      local_348 = local_34c;
      break;
    case 8:
      break;
    default:
      goto switchD_0051dc2c_default;
    }
    local_368 = (T_object *)local_348[1];
  }
switchD_0051dc2c_default:
  local_372 = local_368->id;
  reserve_combat_target(local_368,object);
  uVar37 = extraout_var;
LAB_0051dc83:
  return CONCAT22(uVar37,local_372);
}
