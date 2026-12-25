#include "../original.h"

// 0050d9a0
/* Earthquake: shake the camera, damage buildings every 32 turns, drop the ground and open a crack
   halfway */

void step_earthquake(T_object *object)

{
  short *psVar1;
  byte bVar2;
  char cVar3;
  undefined2 uVar4;
  undefined3 uVar5;
  bool bVar6;
  byte bVar7;
  short sVar8;
  uint uVar9;
  int iVar10;
  uint uVar11;
  int iVar12;
  int iVar13;
  T_object *poVar14;
  undefined2 extraout_var;
  undefined2 extraout_var_00;
  int iVar15;
  byte local_c6;
  byte bStack_c5;
  byte bStack_c4;
  char cStack_c3;
  undefined1 uStack_c2;
  undefined1 uStack_c1;
  byte bStack_bf;
  undefined2 uStack_bc;
  undefined2 uStack_ba;
  int local_b8;
  T_position local_a0;
  undefined1 local_98 [152];

  FUN_0056e070();
  sVar8 = *(short *)&object->field_0x6c + -1;
  *(short *)&object->field_0x6c = sVar8;
  if (sVar8 == 0) {
    FUN_0056e0d0(DAT_005e4bfc);
    FUN_0056d200(local_98);
    remove_object(object);
    return;
  }
  if ((object->flags4 & 0x10) == 0) {
    uVar9 = cosmetic_random * 0x24a1 + 0x24df;
    uVar11 = uVar9 >> 0xd;
    cosmetic_random = uVar11 | uVar9 * 0x80000;
    FUN_0056e0f0((&PTR_DAT_005da060)[uVar11 & 3]);
    FUN_0056d200(local_98);
    play_sound(object,0xad,2);
  }
  iVar10 = (int)*(short *)&object->field_0x6c;
  if (0x3c < iVar10) {
    iVar10 = 0x78 - iVar10;
  }
  if ((int)(uint)camera_shake < (*(int *)(maybe_sin + ((iVar10 << 9) / 0x78) * 4) << 8) >> 0x10) {
    camera_shake = (byte)((uint)*(int *)(maybe_sin + ((iVar10 << 9) / 0x78) * 4) >> 8);
  }
  load_level_flags = load_level_flags | 0x40;
  if ((object->field_0x6c & 0x1f) == 0) {
    iVar10 = 0x10;
    local_c6 = (byte)*(undefined2 *)&object->field_0x72;
    bStack_c5 = (byte)((ushort)*(undefined2 *)&object->field_0x72 >> 8);
    cStack_c3 = bStack_c5 + -0x10;
    do {
      bStack_c4 = local_c6 + -0x10;
      for (iVar15 = 0x10; iVar15 != 0; iVar15 = iVar15 + -1) {
        for (poVar14 = object_by_id
                       [(short)(&game_state.cells[0].first_object)
                               [((CONCAT11(cStack_c3,bStack_c4) & 0xfe) * 2 |
                                CONCAT11(cStack_c3,bStack_c4) & 0xfe00) * 2]];
            poVar14 != (T_object *)0x0; poVar14 = object_by_id[poVar14->cell_next]) {
          if (((poVar14->class == 2) && (poVar14->model != 0x12)) &&
             (uVar9 = game_state.random * 0x24a1 + 0x24df, uVar11 = uVar9 >> 0xd,
             game_state.random = uVar11 | uVar9 * 0x80000, ((byte)uVar11 & 0x7f) < 0x14)) {
            cVar3 = poVar14->field_0xa6;
            while (cVar3 != '\0') {
              leave_building_slot(poVar14,0);
              cVar3 = poVar14->field_0xa6;
            }
            create_object(7,0xe,object->tribe,(T_position *)&poVar14->x);
          }
        }
        bStack_c4 = bStack_c4 + '\x02';
      }
      iVar10 = iVar10 + -1;
      cStack_c3 = cStack_c3 + '\x02';
    } while (iVar10 != 0);
  }
  if (*(short *)&object->field_0x6c != 0x3c) {
    return;
  }
  uVar4 = *(undefined2 *)&object->field_0x72;
  local_c6 = (byte)uVar4;
  bStack_c5 = (byte)((ushort)uVar4 >> 8);
  play_sound(object,0x15,0);
  switch(object->field_0x74) {
  case 0:
    local_c6 = local_c6 - 0x14;
    bStack_c5 = bStack_c5 - 0x14;
    local_b8 = 0x14;
    uStack_bc = 10;
    uStack_ba = 0;
    break;
  case 2:
    local_c6 = local_c6 - 0x14;
    local_b8 = 0x14;
    uStack_bc = 10;
    uStack_ba = 0;
    break;
  case 3:
    local_c6 = local_c6 - 0x14;
  case 1:
    bStack_c5 = bStack_c5 - 0x14;
    local_b8 = 10;
    uStack_bc = 0x14;
    uStack_ba = 0;
  }
  bVar2 = bStack_c5;
  for (iVar10 = CONCAT22(uStack_ba,uStack_bc); iVar10 != 0; iVar10 = iVar10 + -1) {
    bStack_c4 = local_c6;
    for (iVar15 = local_b8; iVar15 != 0; iVar15 = iVar15 + -1) {
      uVar11 = (CONCAT11(bVar2,bStack_c4) & 0xfe) * 2 | CONCAT11(bVar2,bStack_c4) & 0xfe00;
      iVar12 = cell_distance(CONCAT22(uStack_bc,uVar4),
                             CONCAT13(uStack_c1,CONCAT12(uStack_c2,CONCAT11(bVar2,bStack_c4))));
      if (iVar12 < 0x1000) {
        local_a0.x = (ushort)(bStack_c4 & 0xfe) << 8;
        bStack_bf = bVar2 & 0xfe;
        uVar5 = CONCAT21(local_a0.y,bStack_c4);
        local_a0.y = (ushort)bStack_bf << 8;
        iVar13 = calc_point_height(((ushort)uVar5 & 0xfffe) << 8,
                                   ((ushort)CONCAT21(local_a0.height,bVar2) & 0xfffe) << 8);
        local_a0.height = (short)iVar13;
        poVar14 = create_object(7,3,object->tribe,&local_a0);
        if (poVar14 != (T_object *)0x0) {
          *(undefined2 *)&poVar14->field_0x6c = 4;
        }
        if (0 < 0x1000 - iVar12) {
          iVar12 = (0x1000 - iVar12) * -600;
          psVar1 = &game_state.cells[0].height + uVar11 * 2;
          *psVar1 = *psVar1 + (short)((int)(iVar12 + (iVar12 >> 0x1f & 0xfffU)) >> 0xc);
        }
        if ((&game_state.cells[0].height)[uVar11 * 2] < 0) {
          (&game_state.cells[0].height)[uVar11 * 2] = 0;
        }
        if (0x400 < (&game_state.cells[0].height)[uVar11 * 2]) {
          (&game_state.cells[0].height)[uVar11 * 2] = 0x400;
        }
      }
      bStack_c4 = bStack_c4 + 2;
    }
    bVar2 = bVar2 + 2;
  }
  switch(object->field_0x74) {
  case 0:
    local_c6 = local_c6 + 10;
    bStack_c5 = bStack_c5 + 0x12;
    uStack_bc = 2;
    uStack_ba = 0;
    local_b8 = 10;
    break;
  case 1:
    local_c6 = local_c6 - 2;
    goto LAB_0050ddb0;
  case 2:
    local_c6 = local_c6 + 10;
    bStack_c5 = bStack_c5 - 2;
    uStack_bc = 2;
    uStack_ba = 0;
    local_b8 = 10;
    break;
  case 3:
    local_c6 = local_c6 + 0x12;
LAB_0050ddb0:
    bStack_c5 = bStack_c5 + 10;
    local_b8 = 2;
    uStack_bc = 10;
    uStack_ba = 0;
  }
  bVar6 = false;
  iVar10 = CONCAT22(uStack_ba,uStack_bc);
  bVar2 = bStack_c5;
  do {
    bVar7 = local_c6;
    iVar15 = local_b8;
    if (iVar10 == 0) {
      add_burnt_ground(2,CONCAT13(bVar2,CONCAT12(local_c6,CONCAT11(bStack_c5,local_c6))),local_b8,
                       CONCAT22(uStack_ba,uStack_bc));
      queue_terrain_update(CONCAT22(extraout_var,*(undefined2 *)&object->field_0x72),10,1);
      notify_terrain_objects
                (1,CONCAT22(extraout_var_00,*(undefined2 *)&object->field_0x72),10,0xffffffff);
      return;
    }
    for (; iVar15 != 0; iVar15 = iVar15 + -1) {
      local_a0.x = (ushort)(bVar7 & 0xfe) << 8;
      local_a0.y = (ushort)(bVar2 & 0xfe) << 8;
      iVar12 = calc_point_height((bVar7 & 0xfffe) << 8,
                                 ((ushort)CONCAT21(local_a0.height,bVar2) & 0xfffe) << 8);
      local_a0.height = (short)iVar12;
      iVar12 = ((CONCAT11(bVar2,bVar7) & 0xfe) * 2 | CONCAT11(bVar2,bVar7) & 0xfe00) * 4;
      if ((terrain_categories[(&game_state.cells[0].category)[iVar12] & 0xf].kind & 2) == 0) {
        create_object(7,0x28,object->tribe,&local_a0);
        uVar9 = game_state.random * 0x24a1 + 0x24df;
        uVar11 = uVar9 >> 0xd;
        game_state.random = uVar11 | uVar9 * 0x80000;
        if (((uVar11 & 1) == 0) &&
           ((terrain_categories[(&game_state.cells[0].category)[iVar12] & 0xf].kind & 0x3c) == 0)) {
          switch(object->field_0x74) {
          case 0:
            if (iVar10 < CONCAT22(uStack_ba,uStack_bc)) {
joined_r0x0050df2a:
              if ((iVar15 < 2) || (local_b8 + -1 < iVar15)) {
LAB_0050df4b:
                bVar6 = true;
              }
            }
            break;
          case 1:
            if (iVar15 < local_b8) {
joined_r0x0050df40:
              if ((iVar10 < 2) || (CONCAT22(uStack_ba,uStack_bc) + -1 < iVar10)) goto LAB_0050df4b;
            }
            break;
          case 2:
            if (CONCAT22(uStack_ba,uStack_bc) == iVar10) goto joined_r0x0050df2a;
            break;
          case 3:
            if (local_b8 == iVar15) goto joined_r0x0050df40;
          }
          if (bVar6) {
            poVar14 = create_object(7,0x22,object->tribe,&local_a0);
            if (poVar14 != (T_object *)0x0) {
              *(short *)&poVar14->field_0x70 =
                   (short)((int)((int)*(short *)&poVar14->field_0x70 +
                                ((int)*(short *)&poVar14->field_0x70 >> 0x1f & 7U)) >> 3);
            }
            bVar6 = false;
          }
        }
      }
      bVar7 = bVar7 + 2;
    }
    iVar10 = iVar10 + -1;
    bVar2 = bVar2 + 2;
  } while( true );
}
