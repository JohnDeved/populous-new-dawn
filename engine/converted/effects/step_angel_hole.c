#include "../original.h"

// 005149f0
/* Dig a ring in the ground that grows for 9 turns */

void step_angel_hole(T_object *object)

{
  int iVar1;
  char cVar2;
  ushort uVar3;
  undefined1 uVar4;
  short sVar5;
  undefined4 in_EAX;
  undefined2 uVar10;
  uint uVar6;
  uint uVar7;
  uint uVar8;
  int iVar9;
  byte bVar11;
  uint uVar12;
  int iVar13;
  undefined4 local_e;
  char local_a;
  undefined2 uStack_8;

  uVar4 = interface_state;
  interface_state = 3;
  if (*(short *)&object->field_0x6c < 9) {
    uVar3 = *(ushort *)&object->field_0x72;
    uVar10 = (undefined2)((uint)in_EAX >> 0x10);
    bVar11 = object->field_0x75;
    local_e = (uint)uVar3;
    if (bVar11 != 1) {
      cVar2 = (-2 - bVar11) * '\x02';
      PART(local_e,2,1) = (char)uVar3;
      PART(local_e,2,1) = PART(local_e,2,1) + cVar2;
      PART(local_e,3,1) = (char)(uVar3 >> 8);
      ((B3 *)((uint8_t *)&(local_e) + 0))->v = CONCAT12(PART(local_e,2,1),uVar3);
      cVar2 = PART(local_e,3,1) + cVar2;
      local_e = CONCAT13(cVar2,(undefined3)local_e);
      uVar6 = (uint)bVar11 << 9;
      uVar8 = uVar6;
      for (iVar1 = (uint)bVar11 * 2 + 4; uVar10 = (undefined2)(uVar8 >> 0x10), iVar1 != 0;
          iVar1 = iVar1 + -1) {
        uStack_8 = (undefined2)iVar1;
        uVar8 = (uint)(byte)object->field_0x75;
        local_a = PART(local_e,2,1);
        for (iVar13 = uVar8 * 2 + 4; iVar13 != 0; iVar13 = iVar13 + -1) {
          uVar7 = (CONCAT11(cVar2,local_a) & 0xfe) * 2 | CONCAT11(cVar2,local_a) & 0xfe00;
          uVar8 = cell_distance(local_e,CONCAT22(uStack_8,CONCAT11(cVar2,local_a)));
          if ((int)uVar8 < (int)uVar6) {
            sVar5 = 0;
            uVar8 = uVar8 - uVar6 / 2;
            uVar12 = (int)uVar8 >> 0x1f;
            iVar9 = (uVar8 ^ uVar12) - uVar12;
            if (iVar9 < 0x200) {
              sVar5 = *(short *)&object->field_0x76;
            }
            sVar5 = (&game_state.cells[0].height)[uVar7 * 2] - (char)object->field_0x74 * sVar5;
            uVar8 = CONCAT22((short)((uint)iVar9 >> 0x10),sVar5);
            (&game_state.cells[0].height)[uVar7 * 2] = sVar5;
            if (sVar5 < 0) {
              (&game_state.cells[0].height)[uVar7 * 2] = 0;
            }
            if (0x400 < (&game_state.cells[0].height)[uVar7 * 2]) {
              (&game_state.cells[0].height)[uVar7 * 2] = 0x400;
            }
          }
          local_a = local_a + '\x02';
        }
        uVar8 = CONCAT31((int3)(uVar8 >> 8),PART(local_e,2,1));
        cVar2 = cVar2 + '\x02';
      }
    }
    uVar8 = local_e;
    if (*(short *)&object->field_0x6c < 8) {
      bVar11 = object->field_0x75 + 1;
      object->field_0x75 = bVar11;
      cVar2 = (-2 - bVar11) * '\x02';
      PART(local_e,2,1) = (char)local_e;
      PART(local_e,2,1) = PART(local_e,2,1) + cVar2;
      PART(local_e,3,1) = (char)(uVar8 >> 8);
      cVar2 = PART(local_e,3,1) + cVar2;
      local_e = CONCAT13(cVar2,(undefined3)local_e);
      *(short *)&object->field_0x76 = *(short *)&object->field_0x76 + -8;
      uVar6 = (uint)bVar11 << 9;
      uVar8 = uVar6;
      for (iVar1 = (uint)bVar11 * 2 + 4; uVar10 = (undefined2)(uVar8 >> 0x10), iVar1 != 0;
          iVar1 = iVar1 + -1) {
        uVar8 = (uint)(byte)object->field_0x75;
        local_a = PART(local_e,2,1);
        for (iVar13 = uVar8 * 2 + 4; uStack_8 = (undefined2)iVar1, iVar13 != 0; iVar13 = iVar13 + -1
            ) {
          uVar7 = (CONCAT11(cVar2,local_a) & 0xfe) * 2 | CONCAT11(cVar2,local_a) & 0xfe00;
          uVar8 = cell_distance(local_e,CONCAT22(uStack_8,CONCAT11(cVar2,local_a)));
          if (((int)uVar8 < (int)uVar6) && ((&game_state.cells[0].height)[uVar7 * 2] != 0)) {
            sVar5 = 0;
            uVar8 = uVar8 - uVar6 / 2;
            uVar12 = (int)uVar8 >> 0x1f;
            iVar9 = (uVar8 ^ uVar12) - uVar12;
            if (iVar9 < 0x200) {
              sVar5 = *(short *)&object->field_0x76;
            }
            sVar5 = (char)object->field_0x74 * sVar5 + (&game_state.cells[0].height)[uVar7 * 2];
            uVar8 = CONCAT22((short)((uint)iVar9 >> 0x10),sVar5);
            (&game_state.cells[0].height)[uVar7 * 2] = sVar5;
            if (sVar5 < 0) {
              (&game_state.cells[0].height)[uVar7 * 2] = 0;
            }
            if (0x400 < (&game_state.cells[0].height)[uVar7 * 2]) {
              (&game_state.cells[0].height)[uVar7 * 2] = 0x400;
            }
          }
          local_a = local_a + '\x02';
        }
        uVar8 = CONCAT31((int3)(uVar8 >> 8),PART(local_e,2,1));
        cVar2 = cVar2 + '\x02';
      }
    }
    queue_terrain_update(local_e,CONCAT22(uVar10,(byte)object->field_0x75 + 2),1);
    process_terrain_updates();
    *(short *)&object->field_0x6c = *(short *)&object->field_0x6c + 1;
  }
  else {
    remove_object(object);
  }
  interface_state = uVar4;
  return;
}
