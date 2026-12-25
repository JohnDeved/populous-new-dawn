#include "../original.h"

// 00512a60
/* WARNING: Removing unreachable block (ram,0x00512e3d) */
/* WARNING: Removing unreachable block (ram,0x00512d3f) */
/* Let lava grow over the ground, then cool */

void step_lava_spread(T_object *object)

{
  uint *puVar1;
  uint *puVar2;
  int iVar3;
  char cVar4;
  undefined2 uVar5;
  undefined2 uVar6;
  undefined2 uVar7;
  undefined2 uVar8;
  undefined1 uVar9;
  uint3 uVar10;
  bool bVar11;
  undefined1 uVar12;
  char cVar13;
  short sVar14;
  undefined4 in_EAX;
  ushort extraout_var;
  ushort uVar20;
  ushort extraout_var_00;
  uint uVar15;
  int iVar16;
  T_object *poVar17;
  uint uVar18;
  undefined4 uVar19;
  byte bVar21;
  byte bVar23;
  uint uVar24;
  int iVar25;
  int iVar26;
  int iVar27;
  byte local_40;
  byte bStack_3f;
  byte bStack_3e;
  byte bStack_3d;
  char local_3c;
  undefined1 uStack_3b;
  undefined1 uStack_3a;
  undefined1 uStack_39;
  undefined1 local_38;
  char cStack_37;
  byte bStack_35;
  struct __attribute__((packed)) { undefined1 local_30[3]; char cStack_2d; char gap_2a[2]; ushort local_2a; char gap_10[24]; int local_10; char gap_8[4]; T_position local_8; char tail[2]; } frame_30;
  byte bVar22;

  uVar20 = (ushort)((uint)in_EAX >> 0x10);
  bVar11 = false;
  if (object->substate == 0) {
    if ((object->flags4 & 0x10) == 0) {
      play_sound(object,0xb5,2);
      uVar20 = extraout_var;
    }
    sVar14 = *(short *)&object->field_0x70 + -1;
    *(short *)&object->field_0x70 = sVar14;
    if ((sVar14 < 1) || (0x20000 < *(int *)&object->field_0x76)) {
      object->substate = 1;
      *(undefined2 *)&object->field_0x70 = 0x10;
    }
  }
  else {
    if (*(short *)&object->field_0x70 == 8) {
      stop_object_sound(0xb5,object);
      uVar20 = extraout_var_00;
    }
    sVar14 = *(short *)&object->field_0x70 + -1;
    *(short *)&object->field_0x70 = sVar14;
    if (sVar14 < 1) {
      bVar11 = true;
    }
  }
  if (bVar11) {
    uVar10 = (byte)(object->x >> 8) & 0xfe;
    uVar18 = CONCAT31((int3)(((uint)uVar20 << 0x10) >> 8),(char)(object->y >> 8)) & 0xfffffffe;
    cVar13 = (char)uVar18;
    (*(uint32_t *)&frame_30.local_30) = CONCAT13(cVar13,uVar10 << 0x10);
    cVar4 = object->field_0x74;
    frame_30.local_30[0] = (char)uVar10;
    frame_30.local_30[0] = frame_30.local_30[0] + cVar4 * -2;
    PART(frame_30.local_30,0,2) = CONCAT11(cVar13 + cVar4 * -2,frame_30.local_30[0]);
    uVar19 = CONCAT31((int3)(uVar18 >> 8),cVar4 * '\x02' + '\x01');
    add_burnt_ground(2,(*(uint32_t *)&frame_30.local_30),uVar19,uVar19);
    remove_object(object);
  }
  else if (object->substate == 0) {
    sVar14 = *(short *)&object->field_0x74;
    uVar5 = object->x;
    uVar7 = object->y;
    iVar3 = sVar14 * 2 + 1;
    uVar9 = (undefined1)((ushort)uVar5 >> 8);
    uVar12 = (undefined1)((ushort)uVar7 >> 8);
    uVar20 = CONCAT11(uVar12,uVar9) & 0xfefe;
    uVar18 = (uVar20 & 0xfe) * 2 | (CONCAT11(uVar12,uVar9) & 0xfefe) & 0xfe00;
    puVar1 = &game_state.cells[0].flags + uVar18;
    uVar24 = (&game_state.cells[0].cliff)[uVar18 * 4] + 8;
    if (0xff < uVar24) {
      uVar24 = 0xff;
    }
    (&game_state.cells[0].cliff)[uVar18 * 4] = (byte)uVar24;
    iVar26 = (&game_state.cells[0].height)[uVar18 * 2] + 1;
    if (0x400 < iVar26) {
      iVar26 = 0x400;
    }
    (&game_state.cells[0].height)[uVar18 * 2] = (short)iVar26;
    uVar24 = *puVar1;
    *puVar1 = uVar24 | 0x4000000;
    *puVar1 = uVar24 | 0xc000000;
    (&game_state.cells[0].darkness)[uVar18 * 4] = 0x80;
    queue_terrain_update
              (CONCAT13(cStack_37,CONCAT12(local_38,CONCAT11(uVar12,uVar9))) & 0xfffffefe,3,1);
    notify_terrain_objects
              (3,CONCAT13(cStack_37,CONCAT12(local_38,CONCAT11(uVar12,uVar9))) & 0xfffffefe,0,
               object->tribe);
    cVar4 = (char)sVar14;
    bVar22 = (byte)uVar20;
    bVar21 = bVar22 + cVar4 * -2;
    bStack_35 = (byte)(uVar20 >> 8);
    bStack_3f = bStack_35 + cVar4 * -2;
    iVar26 = iVar3;
    local_40 = bVar21;
    frame_30.local_10 = iVar3;
    if (iVar3 != 0) {
      do {
        while (iVar26 == 0) {
          frame_30.local_10 = frame_30.local_10 + -1;
          bStack_3f = bStack_3f + 2;
          iVar26 = iVar3;
          local_40 = bVar21;
          if (frame_30.local_10 == 0) {
            return;
          }
        }
        uVar18 = (CONCAT11(bStack_3f,local_40) & 0xfe) * 2 | CONCAT11(bStack_3f,local_40) & 0xfe00;
        iVar27 = uVar18 * 4;
        puVar1 = &game_state.cells[0].flags + uVar18;
        if ((&game_state.cells[0].cliff)[iVar27] < 0xc5) goto LAB_00512f43;
        uVar15 = game_state.random * 0x24a1 + 0x24df;
        uVar24 = uVar15 >> 0xd;
        game_state.random = uVar24 | uVar15 * 0x80000;
        if ((uVar24 & 0x7f) == 0) {
          frame_30.local_8.x = (local_40 + 1) * 0x100;
          frame_30.local_8.y = (bStack_3f + 1) * 0x100;
          iVar16 = calc_point_height(frame_30.local_8.x,frame_30.local_8.y);
          frame_30.local_8.height = (short)iVar16;
          uVar15 = game_state.random * 0x24a1 + 0x24df;
          uVar24 = uVar15 >> 0xd;
          game_state.random = uVar24 | uVar15 * 0x80000;
          if ((uVar24 & 1) == 0) {
            bVar23 = 0x2b;
          }
          else {
            bVar23 = 0x40;
          }
          poVar17 = create_object(7,bVar23,object->tribe,&frame_30.local_8);
          if ((poVar17 != (T_object *)0x0) &&
             (poVar17->flags4 = poVar17->flags4 | 0x400000, poVar17->model == 0x41)) {
            poVar17->palette = 0xfe;
          }
        }
        bVar23 = (&game_state.cells[0].object_shadow)[iVar27] >> 4;
        if (bVar23 == 0) {
          (&game_state.cells[0].cliff)[iVar27] = (&game_state.cells[0].cliff)[iVar27];
          iVar16 = (&game_state.cells[0].height)[uVar18 * 2] + 10;
          if (0x400 < iVar16) {
            iVar16 = 0x400;
          }
          (&game_state.cells[0].height)[uVar18 * 2] = (short)iVar16;
          uVar18 = *puVar1;
          *puVar1 = uVar18 | 0x4000000;
          *puVar1 = uVar18 | 0xc000000;
          (&game_state.cells[0].darkness)[iVar27] = 0x80;
          *(int *)&object->field_0x76 = *(int *)&object->field_0x76 + -8;
          queue_terrain_update
                    (CONCAT13(bStack_3d,CONCAT12(bStack_3e,CONCAT11(bStack_3f,local_40))),2,1);
          goto LAB_00512f43;
        }
        bStack_3e = local_40;
        bStack_3d = bStack_3f;
        switch(bVar23) {
        case 1:
          bStack_3d = bStack_3f + 2;
          break;
        case 2:
          bStack_3e = local_40 + 2;
          break;
        case 3:
          bStack_3d = bStack_3f - 2;
          break;
        case 4:
          bStack_3e = local_40 - 2;
          break;
        case 5:
          bStack_3e = local_40 + 2;
          goto LAB_00512e04;
        case 6:
          bStack_3d = bStack_3f - 2;
          bStack_3e = local_40 + 2;
          break;
        case 7:
          bStack_3d = bStack_3f - 2;
          bStack_3e = local_40 - 2;
          break;
        case 8:
          bStack_3e = local_40 - 2;
LAB_00512e04:
          bStack_3d = bStack_3f + 2;
        }
        uVar24 = (CONCAT11(bStack_3d,bStack_3e) & 0xfe) * 2 | CONCAT11(bStack_3d,bStack_3e) & 0xfe00
        ;
        iVar16 = uVar24 * 4;
        puVar2 = &game_state.cells[0].flags + uVar24;
        (&game_state.cells[0].cliff)[iVar27] = (&game_state.cells[0].cliff)[iVar27];
        iVar25 = (&game_state.cells[0].height)[uVar18 * 2] + -2;
        if (0x400 < iVar25) {
          iVar25 = 0x400;
        }
        (&game_state.cells[0].height)[uVar18 * 2] = (short)iVar25;
        uVar18 = *puVar1;
        *puVar1 = uVar18 | 0x4000000;
        *puVar1 = uVar18 | 0xc000000;
        (&game_state.cells[0].darkness)[iVar27] = 0x80;
        *(int *)&object->field_0x76 = *(int *)&object->field_0x76 + -8;
        queue_terrain_update
                  (CONCAT13(bStack_3d,CONCAT12(bStack_3e,CONCAT11(bStack_3f,local_40))),2,1);
        uVar18 = (&game_state.cells[0].cliff)[iVar16] + 0x20;
        if (0xff < uVar18) {
          uVar18 = 0xff;
        }
        (&game_state.cells[0].cliff)[iVar16] = (byte)uVar18;
        iVar25 = (&game_state.cells[0].height)[uVar24 * 2] + 4;
        if (0x400 < iVar25) {
          iVar25 = 0x400;
        }
        (&game_state.cells[0].height)[uVar24 * 2] = (short)iVar25;
        uVar18 = *puVar2;
        *puVar2 = uVar18 | 0x4000000;
        *puVar2 = uVar18 | 0xc000000;
        (&game_state.cells[0].darkness)[iVar16] = 0x80;
        *(int *)&object->field_0x76 = *(int *)&object->field_0x76 + 0x18;
        queue_terrain_update
                  (CONCAT13(uStack_3b,CONCAT12(local_3c,CONCAT11(bStack_3d,bStack_3e))),2,1);
        iVar16 = (uint)bVar22 - (uint)bStack_3e;
        if (iVar16 < 0) {
          iVar16 = (uint)bStack_3e - (uint)bVar22;
        }
        if (0x80 < iVar16) {
          iVar16 = 0x100 - iVar16;
        }
        iVar25 = (uint)bStack_35 - (uint)bStack_3d;
        if (iVar25 < 0) {
          iVar25 = (uint)bStack_3d - (uint)bStack_35;
        }
        if (0x80 < iVar25) {
          iVar25 = 0x100 - iVar25;
        }
        if (iVar25 <= iVar16) {
          iVar25 = iVar16;
        }
        if ((int)*(short *)&object->field_0x74 < iVar25 >> 1) {
          *(short *)&object->field_0x74 = (short)(iVar25 >> 1);
        }
LAB_00512f43:
        if (0x9f < (&game_state.cells[0].cliff)[iVar27]) {
          notify_terrain_objects
                    (3,CONCAT13(bStack_3d,CONCAT12(bStack_3e,CONCAT11(bStack_3f,local_40))),0,
                     object->tribe);
        }
        iVar26 = iVar26 + -1;
        local_40 = local_40 + 2;
      } while( true );
    }
  }
  else if (object->substate == 1) {
    uVar6 = object->x;
    uVar8 = object->y;
    frame_30.local_2a = CONCAT11((char)((ushort)uVar8 >> 8),(char)((ushort)uVar6 >> 8)) & 0xfefe;
    cVar13 = (char)*(short *)&object->field_0x74;
    cStack_37 = (char)(frame_30.local_2a >> 8);
    cVar4 = cStack_37 + cVar13 * -2;
    iVar3 = *(short *)&object->field_0x74 * 2 + 1;
    for (iVar26 = iVar3; iVar27 = iVar3, local_3c = (char)frame_30.local_2a + cVar13 * -2, iVar26 != 0;
        iVar26 = iVar26 + -1) {
      for (; iVar27 != 0; iVar27 = iVar27 + -1) {
        uVar18 = (CONCAT11(cVar4,local_3c) & 0xfe) * 2 | CONCAT11(cVar4,local_3c) & 0xfe00;
        bVar21 = (&game_state.cells[0].cliff)[uVar18 * 4];
        if (0x7f < bVar21) {
          (&game_state.cells[0].cliff)[uVar18 * 4] = bVar21 - 8;
          queue_terrain_update(CONCAT13(uStack_39,CONCAT12(uStack_3a,CONCAT11(cVar4,local_3c))),2,1)
          ;
        }
        local_3c = local_3c + '\x02';
      }
      cVar4 = cVar4 + '\x02';
    }
  }
  return;
}
