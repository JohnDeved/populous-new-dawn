#include "../original.h"

// 0050e060
/* Volcano: raise a cone, set people on fire, collapse buildings, start lava and throw rocks */

void step_volcano(T_object *object)

{
  char cVar1;
  char cVar2;
  undefined2 uVar3;
  uint *puVar4;
  char cVar5;
  ushort uVar6;
  ushort uVar7;
  ushort uVar8;
  ushort uVar9;
  ushort uVar10;
  ushort uVar11;
  ushort uVar12;
  char cVar13;
  undefined1 uVar14;
  byte bVar15;
  short sVar16;
  uint uVar17;
  int iVar18;
  uint uVar19;
  int iVar20;
  int iVar21;
  uint uVar22;
  T_object *poVar23;
  undefined2 extraout_var;
  short *psVar24;
  int iVar25;
  int iVar26;
  int iVar27;
  int *piVar28;
  undefined2 local_12a;
  undefined4 local_128;
  ushort local_124;
  undefined2 uStack_120;
  T_position local_f8;
  T_position local_f0;
  T_position local_e8;
  int local_e0;
  ushort local_dc;
  int local_d8;
  ushort local_d4;
  int local_d0;
  ushort local_cc;
  int local_c8;
  ushort local_c4;
  int local_c0;
  ushort local_bc;
  int local_b8;
  ushort local_b4;
  int local_b0;
  ushort local_ac;
  int local_a8;
  ushort local_a4;
  uint *local_a0;
  ushort local_9c;
  int local_98 [38];

  FUN_0056e070();
  sVar16 = *(short *)&object->field_0x6c + -1;
  *(short *)&object->field_0x6c = sVar16;
  if (sVar16 == 0) {
    FUN_0056e0d0(DAT_005e4bfc);
    FUN_0056d200(local_98);
    remove_object(object);
  }
  else {
    if ((object->flags4 & 0x10) == 0) {
      uVar17 = cosmetic_random * 0x24a1 + 0x24df;
      uVar19 = uVar17 >> 0xd;
      cosmetic_random = uVar19 | uVar17 * 0x80000;
      FUN_0056e0f0((&PTR_DAT_005da060)[uVar19 & 3]);
      FUN_0056d200(local_98);
      play_sound(object,0xaf,2);
    }
    iVar18 = (int)*(short *)&object->field_0x6c;
    if (0x50 < iVar18) {
      iVar18 = 0xa0 - iVar18;
    }
    if ((int)(uint)camera_shake < (*(int *)(maybe_sin + ((iVar18 << 9) / 0xa0) * 4) << 7) >> 0x10) {
      camera_shake = (byte)((uint)(*(int *)(maybe_sin + ((iVar18 << 9) / 0xa0) * 4) << 7) >> 0x10);
    }
    load_level_flags = load_level_flags | 0x40;
    iVar18 = -(int)*(short *)&object->field_0x6c;
    iVar25 = iVar18 + 0xa0;
    if (iVar25 < 0x51) {
      if (iVar25 == 0x50) {
        play_sound(object,0xb0,0);
        return;
      }
    }
    else if (iVar25 < 0x8c) {
      uVar3 = *(undefined2 *)&object->field_0x72;
      iVar26 = iVar18 + 0x50;
      iVar25 = 0xe;
      PART(local_128,2,1) = (char)uVar3;
      PART(local_128,3,1) = (char)((ushort)uVar3 >> 8);
      ((B3 *)((uint8_t *)&(local_128) + 0))->v = (uint3)CONCAT11(PART(local_128,3,1),PART(local_128,2,1) + -0xe) << 0x10;
      local_128 = CONCAT13(PART(local_128,3,1) + -0xe,(int3)local_128);
      local_128 = CONCAT22(PART(local_128,2,2),PART(local_128,2,2));
      do {
        uStack_120 = (undefined2)iVar25;
        for (iVar27 = 0xe; iVar27 != 0; iVar27 = iVar27 + -1) {
          uVar19 = (local_128 & 0xfe) * 2 | local_128 & 0xfe00;
          iVar20 = cell_distance(CONCAT22(uStack_120,uVar3),local_128);
          if (iVar20 < 0xa00) {
            iVar20 = iVar20 + -0x500;
            if (iVar20 < 0) {
              iVar21 = 1;
              if (iVar20 == -0x280 || -iVar20 < 0x280) {
                iVar21 = (*(int *)(maybe_cos + ((iVar20 * -0x400) / 0x500) * 4) << 10) >> 0x10;
              }
              iVar20 = (int)(&game_state.cells[0].height)[uVar19 * 2];
              if (iVar21 != iVar20) goto LAB_0050e255;
            }
            else {
              iVar21 = ((0x500 - iVar20) * 0x400) / 0x500;
              iVar20 = (int)(&game_state.cells[0].height)[uVar19 * 2];
              if (iVar20 < iVar21) {
LAB_0050e255:
                psVar24 = &game_state.cells[0].height + uVar19 * 2;
                *psVar24 = *psVar24 + (short)((iVar21 - iVar20) / (0x3c - iVar26));
              }
            }
            psVar24 = &game_state.cells[0].height + uVar19 * 2;
            if (*psVar24 < 0) {
              *psVar24 = 0;
            }
            if (0x400 < *psVar24) {
              *psVar24 = 0x400;
            }
          }
          local_128 = CONCAT31(((B3 *)((uint8_t *)&(local_128) + 1))->v,(char)local_128 + '\x02');
        }
        uVar14 = PART(local_128,2,1);
        iVar25 = iVar25 + -1;
        local_128 = CONCAT31(CONCAT21(PART(local_128,2,2),PART(local_128,1,1) + '\x02'),uVar14);
        if (iVar25 == 0) {
          if ((0x18 < iVar26) && (iVar26 < 0x33)) {
            local_e8.x = object->x;
            local_e8.y = object->y;
            local_e8.height = object->height;
            uVar17 = game_state.random * 0x24a1 + 0x24df;
            uVar19 = uVar17 >> 0xd;
            uVar22 = (uVar19 | uVar17 * 0x80000) * 0x24a1 + 0x24df;
            uVar17 = uVar22 >> 0xd;
            game_state.random = uVar17 | uVar22 * 0x80000;
            move_by_angle(&local_e8,(ushort)uVar17 & 0x7ff,((ushort)uVar19 & 0x1ff) * 2 + 0x600);
            create_object(5,0xd,object->tribe,&local_e8);
          }
          if ((0x22 < iVar26) && (iVar26 < 0x47)) {
            local_f8.x = object->x;
            local_f8.y = object->y;
            local_f8.height = object->height;
            uVar17 = game_state.random * 0x24a1 + 0x24df;
            uVar19 = uVar17 >> 0xd;
            uVar22 = (uVar19 | uVar17 * 0x80000) * 0x24a1 + 0x24df;
            uVar17 = uVar22 >> 0xd;
            game_state.random = uVar17 | uVar22 * 0x80000;
            move_by_angle(&local_f8,(ushort)uVar17 & 0x7ff,((ushort)uVar19 & 0x7f) * 2);
            uVar17 = game_state.random * 0x24a1 + 0x24df;
            uVar19 = uVar17 >> 0xd;
            game_state.random = uVar19 | uVar17 * 0x80000;
            bVar15 = (byte)uVar19 & 7;
            if (bVar15 < 2) {
              uVar17 = game_state.random * 0x24a1 + 0x24df;
              uVar19 = uVar17 >> 0xd;
              game_state.random = uVar19 | uVar17 * 0x80000;
              for (uVar19 = uVar19 & 7; uVar19 != 0; uVar19 = uVar19 - 1) {
                create_object(8,7,object->tribe,&local_f8);
              }
            }
            else if ((bVar15 < 4) &&
                    (poVar23 = create_object(8,8,object->tribe,&local_f8), poVar23 != (T_object *)0x0)
                    ) {
              poVar23->height = poVar23->height + 100;
            }
          }
          if ((0x27 < iVar26) && (iVar26 < 0xa1)) {
            local_f0.x = object->x;
            local_f0.y = object->y;
            local_f0.height = object->height;
            uVar17 = game_state.random * 0x24a1 + 0x24df;
            uVar19 = uVar17 >> 0xd;
            uVar22 = (uVar19 | uVar17 * 0x80000) * 0x24a1 + 0x24df;
            uVar17 = uVar22 >> 0xd;
            game_state.random = uVar17 | uVar22 * 0x80000;
            move_by_angle(&local_f0,(ushort)uVar17 & 0x7ff,((ushort)uVar19 & 0x7f) * 2);
            poVar23 = create_object(7,0x40,object->tribe,&local_f0);
            if (poVar23 != (T_object *)0x0) {
              poVar23->flags4 = poVar23->flags4 | 0x400000;
            }
          }
          if (iVar26 == 0x1e) {
            iVar25 = 6;
            PART(local_128,2,1) = (char)*(undefined2 *)&object->field_0x72;
            PART(local_128,3,1) = (char)((ushort)*(undefined2 *)&object->field_0x72 >> 8);
            ((B3 *)((uint8_t *)&(local_128) + 0))->v = (uint3)CONCAT11(PART(local_128,3,1),PART(local_128,2,1) + -6) << 0x10;
            local_128 = CONCAT13(PART(local_128,3,1) + -6,(int3)local_128);
            local_128 = CONCAT22(PART(local_128,2,2),PART(local_128,2,2));
            do {
              for (iVar27 = 6; iVar27 != 0; iVar27 = iVar27 + -1) {
                for (poVar23 = object_by_id
                               [(short)(&game_state.cells[0].first_object)
                                       [((local_128 & 0xfe) * 2 | local_128 & 0xfe00) * 2]];
                    poVar23 != (T_object *)0x0; poVar23 = object_by_id[poVar23->cell_next]) {
                  if (poVar23->class == 1) {
                    if ((poVar23->model != 7) || (poVar23->tribe != object->tribe)) {
                      poVar23->flags2 = poVar23->flags2 | 8;
                      note_attacker_tribe(poVar23,object->tribe);
                    }
                  }
                  else if ((poVar23->class == 2) && (poVar23->state != 3)) {
                    if ((poVar23->flags2 & 0x100000) == 0) {
                      empty_unit_function(poVar23);
                      poVar23->state = 3;
                      init_object_state(poVar23);
                    }
                    poVar23->substate = 1;
                    poVar23->flags2 = poVar23->flags2 | 0x40000000;
                  }
                }
                local_128 = CONCAT31(((B3 *)((uint8_t *)&(local_128) + 1))->v,(char)local_128 + '\x02');
              }
              uVar14 = PART(local_128,2,1);
              iVar25 = iVar25 + -1;
              local_128 = CONCAT31(CONCAT21(PART(local_128,2,2),PART(local_128,1,1) + '\x02'),uVar14);
            } while (iVar25 != 0);
          }
          if (0x1d < iVar26) {
            local_124 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
            PART(local_12a,0,1) = (char)local_124;
            cVar5 = (char)local_12a;
            PART(local_12a,1,1) = (char)(local_124 >> 8);
            cVar13 = PART(local_12a,1,1);
            PART(local_12a,1,1) = PART(local_12a,1,1) + '\x02';
            local_12a = CONCAT11(PART(local_12a,1,1),(char)local_12a + -2);
            uVar6 = local_12a;
            local_dc = local_12a;
            local_12a = CONCAT11(PART(local_12a,1,1),cVar5);
            uVar7 = local_12a;
            local_d4 = local_12a;
            cVar1 = cVar5 + '\x02';
            local_12a = CONCAT11(PART(local_12a,1,1),cVar1);
            uVar8 = local_12a;
            local_cc = local_12a;
            local_12a = CONCAT11(cVar13,cVar1);
            uVar9 = local_12a;
            local_c4 = local_12a;
            cVar2 = cVar13 + -2;
            local_12a = CONCAT11(cVar2,cVar1);
            uVar10 = local_12a;
            local_bc = local_12a;
            local_12a = CONCAT11(cVar2,cVar5);
            uVar11 = local_12a;
            local_b4 = local_12a;
            local_12a = CONCAT11(cVar2,cVar5 + -2);
            uVar12 = local_12a;
            local_ac = local_12a;
            local_12a = CONCAT11(cVar13,cVar5 + -2);
            local_a4 = local_12a;
            local_9c = local_124;
            local_e0 = ((uVar6 & 0xfe) * 2 | uVar6 & 0xfe00) * 4 + 0x8a03e4;
            local_d8 = ((uVar7 & 0xfe) * 2 | uVar7 & 0xfe00) * 4 + 0x8a03e4;
            local_d0 = ((uVar8 & 0xfe) * 2 | uVar8 & 0xfe00) * 4 + 0x8a03e4;
            local_c8 = ((uVar9 & 0xfe) * 2 | uVar9 & 0xfe00) * 4 + 0x8a03e4;
            local_c0 = ((uVar10 & 0xfe) * 2 | uVar10 & 0xfe00) * 4 + 0x8a03e4;
            local_b8 = ((uVar11 & 0xfe) * 2 | uVar11 & 0xfe00) * 4 + 0x8a03e4;
            local_b0 = ((uVar12 & 0xfe) * 2 | uVar12 & 0xfe00) * 4 + 0x8a03e4;
            local_a8 = ((local_12a & 0xfe) * 2 | local_12a & 0xfe00) * 4 + 0x8a03e4;
            uVar19 = (local_124 & 0xfe) * 2 | local_124 & 0xfe00;
            iVar25 = uVar19 * 4;
            local_a0 = &game_state.cells[0].flags + uVar19;
            iVar26 = ((iVar18 + 0x32) * 0x3b0) / 0x1e;
            uVar19 = (&game_state.cells[0].cliff)[iVar25] + 10;
            if (0xff < uVar19) {
              uVar19 = 0xff;
            }
            (&game_state.cells[0].cliff)[iVar25] = (byte)uVar19;
            uVar19 = *local_a0;
            piVar28 = &local_e0;
            *local_a0 = uVar19 | 0x4000000;
            *local_a0 = uVar19 | 0xc000000;
            (&game_state.cells[0].darkness)[iVar25] = 0x80;
            do {
              puVar4 = (uint *)*piVar28;
              if ((short)puVar4[1] < iVar26) {
                *(short *)(puVar4 + 1) = (short)iVar26;
                uVar19 = *(byte *)((int)puVar4 + 10) + 0x10;
                if (0xff < uVar19) {
                  uVar19 = 0xff;
                }
                *(char *)((int)puVar4 + 10) = (char)uVar19;
                uVar19 = *puVar4;
                *puVar4 = uVar19 | 0x4000000;
                *puVar4 = uVar19 | 0xc000000;
                *(undefined1 *)((int)puVar4 + 0xd) = 0x80;
              }
              piVar28 = piVar28 + 2;
            } while (piVar28 < local_98);
            if (iVar18 + 0x32 == 0) {
              create_object(7,0x22,object->tribe,(T_position *)&object->x);
              create_object(7,0x23,object->tribe,(T_position *)&object->x);
            }
          }
          queue_terrain_update(*(undefined2 *)&object->field_0x72,7,1);
          notify_terrain_objects
                    (1,CONCAT22(extraout_var,*(undefined2 *)&object->field_0x72),7,0xffffffff);
          return;
        }
      } while( true );
    }
  }
  return;
}
