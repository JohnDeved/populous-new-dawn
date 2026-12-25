#include "../original.h"

// 00513bb0
/* Apply a hill, valley, rise or dip over 30 turns */

void step_land_shape(T_object *object)

{
  int iVar1;
  char cVar2;
  byte bVar3;
  undefined2 uVar4;
  short sVar5;
  uint uVar6;
  uint uVar7;
  int iVar8;
  int iVar9;
  int iVar10;
  undefined4 local_a;
  char local_6;
  undefined2 uStack_4;

  sVar5 = *(short *)&object->field_0x6c + -1;
  *(short *)&object->field_0x6c = sVar5;
  if (sVar5 == 0) {
    remove_object(object);
    return;
  }
  uVar4 = *(undefined2 *)&object->field_0x72;
  bVar3 = object->field_0x75;
  iVar10 = (uint)bVar3 * 0x200;
  cVar2 = (-2 - bVar3) * '\x02';
  PART(local_a,2,1) = (char)uVar4;
  PART(local_a,2,1) = PART(local_a,2,1) + cVar2;
  PART(local_a,3,1) = (char)((ushort)uVar4 >> 8);
  cVar2 = PART(local_a,3,1) + cVar2;
  local_a = CONCAT13(cVar2,CONCAT12(PART(local_a,2,1),uVar4));
  iVar1 = (uint)bVar3 * 2 + 4;
  iVar9 = iVar1;
  for (; iVar1 != 0; iVar1 = iVar1 + -1) {
    uVar7 = (uint)(byte)object->field_0x75;
    local_6 = PART(local_a,2,1);
    for (iVar9 = uVar7 * 2 + 4; uStack_4 = (undefined2)iVar1, iVar9 != 0; iVar9 = iVar9 + -1) {
      uVar6 = (CONCAT11(cVar2,local_6) & 0xfe) * 2 | CONCAT11(cVar2,local_6) & 0xfe00;
      uVar7 = cell_distance(local_a,CONCAT22(uStack_4,CONCAT11(cVar2,local_6)));
      if ((int)uVar7 < iVar10) {
        iVar8 = *(int *)(maybe_cos + ((int)(uVar7 << 9) / iVar10) * 4) *
                (uint)*(ushort *)&object->field_0x76;
        sVar5 = (short)(CONCAT44(iVar8 >> 0x1f,iVar8 >> 0x10) / 0x1e) *
                (short)(char)object->field_0x74 + (&game_state.cells[0].height)[uVar6 * 2];
        (&game_state.cells[0].height)[uVar6 * 2] = sVar5;
        if (sVar5 < 0) {
          (&game_state.cells[0].height)[uVar6 * 2] = 0;
        }
        if (0x400 < (&game_state.cells[0].height)[uVar6 * 2]) {
          (&game_state.cells[0].height)[uVar6 * 2] = 0x400;
        }
        uVar7 = notify_terrain_objects(1,CONCAT22(uStack_4,CONCAT11(cVar2,local_6)),1,0xffffffff);
      }
      local_6 = local_6 + '\x02';
    }
    iVar9 = CONCAT31((int3)(uVar7 >> 8),PART(local_a,2,1));
    cVar2 = cVar2 + '\x02';
  }
  queue_terrain_update
            (local_a,CONCAT22((short)((uint)iVar9 >> 0x10),(byte)object->field_0x75 + 2),1);
  return;
}
