#include "../original.h"

// 004ea6b0
/* Move route ends out of buildings and off the coast; a passenger starts at the vehicle */

void correct_route_endpoints(T_person *person,uint *param_2,byte *param_3)

{
  int iVar1;
  undefined4 uVar2;
  short sVar3;
  uint uVar4;
  uint uVar5;
  int iVar6;
  int iVar7;
  bool bVar8;
  struct __attribute__((packed)) { undefined1 uStack_c; byte bStack_b; short sStack_a; undefined4 local_8; undefined4 local_4; } frame_c;

  uVar2 = *(undefined4 *)param_3;
  uVar4 = *param_2;
  frame_c.uStack_c = (undefined1)uVar4;
  frame_c.bStack_b = (byte)(uVar4 >> 8);
  frame_c.local_8 = (uint)(CONCAT21((ushort)(frame_c.bStack_b & 0xfe) << 8,frame_c.uStack_c) & 0xfffffe) << 8;
  PART(frame_c.local_4,0,1) = (byte)uVar2;
  frame_c.bStack_b = (byte)frame_c.local_4 & 0xfe;
  frame_c.uStack_c = 0;
  PART(frame_c.local_4,1,1) = (byte)((uint)uVar2 >> 8);
  frame_c.sStack_a = (ushort)(PART(frame_c.local_4,1,1) & 0xfe) << 8;
  uVar4 = (((ushort)uVar4 & 0xfefe) & 0xfe) * 2 | ((ushort)uVar4 & 0xfefe) & 0xfe00;
  iVar7 = uVar4 * 4;
  uVar5 = (((ushort)uVar2 & 0xfefe) & 0xfe) * 2 | ((ushort)uVar2 & 0xfefe) & 0xfe00;
  bVar8 = (*(byte *)((int)&game_state.cells[0].flags + iVar7 + 1) & 2) != 0;
  iVar1 = uVar5 * 4;
  frame_c.local_4 = uVar2;
  if (bVar8) {
    building_outside_point
              ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar4 * 2] & 0x3ff],
               (short *)&frame_c.local_8);
  }
  if ((*(byte *)((int)&game_state.cells[0].flags + iVar1 + 1) & 2) != 0) {
    PART(game_state,755280,4) = person;
    iVar6 = path_cell_blocked((ushort)frame_c.local_4);
    if (iVar6 != 0) {
      bVar8 = true;
      building_outside_point
                ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar5 * 2] & 0x3ff],
                 (short *)&frame_c.uStack_c);
    }
  }
  if (person->vehicle == 0) {
    if ((terrain_categories[(&game_state.cells[0].category)[iVar7] & 0xf].kind & 0x3c) != 0) {
      bVar8 = true;
      sVar3 = shore_direction(&frame_c.local_8);
      iVar7 = (uint)(sVar3 * 0x100 + 0x400U & 0x7ff) * 4;
      frame_c.local_8 = CONCAT22(PART(frame_c.local_8,2,2) + (short)((uint)(*(int *)(maybe_cos + iVar7) << 9) >> 0x10),
                         (short)frame_c.local_8 + (short)((uint)(*(int *)(maybe_sin + iVar7) << 9) >> 0x10))
      ;
    }
    if ((terrain_categories[(&game_state.cells[0].category)[iVar1] & 0xf].kind & 0x3c) != 0) {
      bVar8 = true;
      sVar3 = shore_direction(&frame_c.uStack_c);
      iVar7 = (uint)(sVar3 * 0x100 + 0x400U & 0x7ff) * 4;
      frame_c.bStack_b = (byte)((ushort)(CONCAT11(frame_c.bStack_b,frame_c.uStack_c) +
                                (short)((uint)(*(int *)(maybe_sin + iVar7) << 9) >> 0x10)) >> 8);
      frame_c.sStack_a = frame_c.sStack_a + (short)((uint)(*(int *)(maybe_cos + iVar7) << 9) >> 0x10);
    }
  }
  else {
    bVar8 = true;
    PART(frame_c.local_8,0,2) = object_by_id[person->vehicle]->x;
    PART(frame_c.local_8,2,2) = object_by_id[person->vehicle]->y;
  }
  if (bVar8) {
    *(char *)param_2 = (char)((uint)frame_c.local_8 >> 8);
    *(char *)((int)param_2 + 1) = (char)((uint)frame_c.local_8 >> 0x18);
    *param_3 = frame_c.bStack_b;
    param_3[1] = (byte)((ushort)frame_c.sStack_a >> 8);
  }
  return;
}
