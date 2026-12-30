#include "../original.h"

// 004d5420
/* Test whether a resting place is on walkable ground and not taken by another person. */

undefined1 resting_slot_available(T_person *person,ushort *slot)

{
  ushort uVar1;
  byte bVar2;
  short sVar3;
  T_person *ppVar4;
  ushort uVar5;
  bool bVar6;
  char cVar7;
  uint uVar8;
  int iVar9;
  short *psVar10;
  struct __attribute__((packed)) { undefined4 local_6; short local_2; } frame_6;

  uVar8 = (*slot & 0xfe) * 2 | *slot & 0xfe00;
  cVar7 = resting_cell_available((T_cell *)(&game_state.cells[0].flags + uVar8));
  if (cVar7 != '\0') {
    bVar6 = false;
    PART(frame_6.local_6,0,2) = *slot & 0xfefe;
    uVar5 = (ushort)frame_6.local_6 >> 8;
    bVar2 = (byte)slot[1];
    psVar10 = resting_circles[6];
    if ((bVar2 & 0xf0) != 0) {
      psVar10 = resting_circles[bVar2 >> 4];
    }
    uVar1 = ((*slot & 0xfe) + 1) * 0x100 + psVar10[(uint)(bVar2 & 0xf) * 2];
    frame_6.local_6 = (uint)uVar1 << 0x10;
    frame_6.local_2 = (uVar5 + 1) * 0x100 + (psVar10 + (uint)(bVar2 & 0xf) * 2)[1];
    frame_6.local_6 = CONCAT31(((B3 *)((uint8_t *)&(frame_6.local_6) + 1))->v,(char)(uVar1 >> 8)) & 0xfffffffe;
    frame_6.local_6 = CONCAT22(PART(frame_6.local_6,2,2),CONCAT11((char)((ushort)frame_6.local_2 >> 8),(undefined1)frame_6.local_6)) &
              0xfffffeff;
    sVar3 = *(short *)&movement_types[person->physics].field_0x10;
    iVar9 = terrain_cell_height_range(frame_6.local_6);
    if ((iVar9 <= sVar3) && (cVar7 = terrain_supports_person((int)&frame_6.local_6 + 2), cVar7 != '\0')) {
      bVar6 = true;
    }
    if (bVar6) {
      ppVar4 = (T_person *)object_by_id[(short)(&game_state.cells[0].first_object)[uVar8 * 2]];
      while( true ) {
        if (ppVar4 == (T_person *)0x0) {
          return 1;
        }
        if ((((ppVar4->class == 1) && ((ppVar4->assignment & 1) != 0)) && (person != ppVar4)) &&
           ((((ppVar4->resting_slot ^ (byte)slot[1]) & 0xf) == 0 && (ppVar4->resting_cell == *slot))
           )) break;
        ppVar4 = (T_person *)object_by_id[ppVar4->cell_next];
      }
    }
  }
  return 0;
}
