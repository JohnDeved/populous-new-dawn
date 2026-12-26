#include "../original.h"

// 005130d0
/* Raise or lower one cell to the next step of 128 */

void step_raise_lower_cell(T_object *object)

{
  char cVar1;
  byte bVar2;
  short sVar3;
  int iVar4;
  uint3 uVar5;
  undefined3 uVar6;
  char cVar7;
  ushort uVar8;
  ushort uVar9;
  ushort uVar10;
  ushort uVar11;
  char cVar12;
  undefined1 uVar13;
  uint uVar14;
  uint uVar15;
  uint uVar16;
  uint uVar17;
  undefined1 uVar18;
  ushort uVar19;
  uint uVar20;
  int iVar21;
  struct __attribute__((packed)) { undefined1 local_56[2]; T_position pStack_54; char gap_4c[2]; undefined4 local_4c; int local_48; ushort local_44; char gap_40[2]; int local_40; ushort local_3c; char gap_38[2]; int local_38; ushort local_34; char gap_30[2]; int local_30; ushort local_2c; char gap_28[2]; int local_28; ushort local_24; char gap_20[2]; int local_20; ushort local_1c; char gap_18[2]; int local_18; ushort local_14; char gap_10[2]; int local_10; ushort local_c; char gap_8[2]; int local_8; ushort local_4; char tail[2]; } frame_56;

  bVar2 = object->substate;
  uVar18 = (undefined1)(object->x >> 8);
  uVar13 = (undefined1)(object->y >> 8);
  PART(frame_56.local_48,0,2) = CONCAT11(uVar13,uVar18) & 0xfefe;
  PART(frame_56.pStack_54.x,0,1) = (char)(ushort)frame_56.local_48;
  PART(frame_56.pStack_54.x,1,1) = (char)((ushort)frame_56.local_48 >> 8);
  cVar12 = PART(frame_56.pStack_54.x,1,1);
  uVar5 = CONCAT12((char)frame_56.pStack_54.x + -2,CONCAT11(uVar13,uVar18));
  (*(uint32_t *)&frame_56.local_56) = uVar5 & 0xfffefe;
  cVar1 = PART(frame_56.pStack_54.x,1,1) + '\x02';
  frame_56.local_44 = (ushort)(CONCAT13(cVar1,uVar5) >> 0x10);
  cVar7 = (char)frame_56.pStack_54.x;
  (*(uint32_t *)&frame_56.local_56) = CONCAT12((char)frame_56.pStack_54.x + '\x02',frame_56.local_56);
  (*(uint32_t *)&frame_56.local_56) = CONCAT13(cVar1,(*(uint32_t *)&frame_56.local_56));
  uVar19 = frame_56.pStack_54.x;
  frame_56.local_3c = frame_56.pStack_54.x;
  (*(uint32_t *)&frame_56.local_56) = CONCAT12(cVar7 + '\x04',frame_56.local_56);
  uVar6 = (*(uint32_t *)&frame_56.local_56);
  (*(uint32_t *)&frame_56.local_56) = CONCAT13(cVar1,(*(uint32_t *)&frame_56.local_56));
  uVar8 = frame_56.pStack_54.x;
  frame_56.local_34 = frame_56.pStack_54.x;
  (*(uint32_t *)&frame_56.local_56) = CONCAT13(cVar12,uVar6);
  uVar9 = frame_56.pStack_54.x;
  frame_56.local_2c = frame_56.pStack_54.x;
  cVar1 = cVar12 + -2;
  (*(uint32_t *)&frame_56.local_56) = CONCAT13(cVar1,uVar6);
  uVar10 = frame_56.pStack_54.x;
  frame_56.local_24 = frame_56.pStack_54.x;
  (*(uint32_t *)&frame_56.local_56) = CONCAT12(cVar7 + '\x02',frame_56.local_56);
  (*(uint32_t *)&frame_56.local_56) = CONCAT13(cVar1,(*(uint32_t *)&frame_56.local_56));
  uVar11 = frame_56.pStack_54.x;
  frame_56.local_1c = frame_56.pStack_54.x;
  frame_56.local_14 = (ushort)(CONCAT13(cVar1,uVar5) >> 0x10);
  frame_56.local_c = (ushort)(CONCAT13(cVar12,uVar5) >> 0x10);
  (*(uint32_t *)&frame_56.local_56) = CONCAT12(cVar7 + '\x02',frame_56.local_56);
  (*(uint32_t *)&frame_56.local_56) = CONCAT13(cVar12,(*(uint32_t *)&frame_56.local_56));
  frame_56.local_4 = frame_56.pStack_54.x;
  frame_56.local_48 = ((frame_56.local_44 & 0xfe) * 2 | frame_56.local_44 & 0xfe00) * 4 + 0x8a03e4;
  uVar14 = (uVar19 & 0xfe) * 2 | uVar19 & 0xfe00;
  frame_56.local_40 = uVar14 * 4 + 0x8a03e4;
  uVar15 = (uVar8 & 0xfe) * 2 | uVar8 & 0xfe00;
  frame_56.local_38 = uVar15 * 4 + 0x8a03e4;
  uVar16 = (uVar9 & 0xfe) * 2 | uVar9 & 0xfe00;
  frame_56.local_30 = uVar16 * 4 + 0x8a03e4;
  frame_56.local_28 = ((uVar10 & 0xfe) * 2 | uVar10 & 0xfe00) * 4 + 0x8a03e4;
  frame_56.local_20 = ((uVar11 & 0xfe) * 2 | uVar11 & 0xfe00) * 4 + 0x8a03e4;
  frame_56.local_18 = ((frame_56.local_14 & 0xfe) * 2 | frame_56.local_14 & 0xfe00) * 4 + 0x8a03e4;
  frame_56.local_10 = ((frame_56.local_c & 0xfe) * 2 | frame_56.local_c & 0xfe00) * 4 + 0x8a03e4;
  uVar17 = (frame_56.pStack_54.x & 0xfe) * 2 | frame_56.pStack_54.x & 0xfe00;
  uVar20 = 0;
  frame_56.local_8 = uVar17 * 4 + 0x8a03e4;
  sVar3 = (&game_state.cells[0].height)[uVar14 * 2];
  if (0 < sVar3) {
    uVar20 = (uint)sVar3;
  }
  uVar14 = (uint)(&game_state.cells[0].height)[uVar15 * 2];
  if ((int)uVar20 < (int)uVar14) {
    uVar20 = uVar14;
  }
  uVar15 = (uint)(&game_state.cells[0].height)[uVar16 * 2];
  if ((int)uVar20 < (int)uVar15) {
    uVar20 = uVar15;
  }
  frame_56.local_4c = (uint)(&game_state.cells[0].height)[uVar17 * 2];
  if ((int)uVar20 < (int)frame_56.local_4c) {
    uVar20 = frame_56.local_4c;
  }
  uVar16 = 0x400;
  if (sVar3 < 0x400) {
    uVar16 = (uint)sVar3;
  }
  if ((int)uVar14 < (int)uVar16) {
    uVar16 = uVar14;
  }
  if ((int)uVar15 < (int)uVar16) {
    uVar16 = uVar15;
  }
  if ((int)frame_56.local_4c < (int)uVar16) {
    uVar16 = frame_56.local_4c;
  }
  if (uVar16 != 0) {
    if (bVar2 == 0) {
      uVar16 = uVar20 + 0x7f & 0xffffff80;
      if (0x400 < (int)uVar16) {
        uVar16 = 0x400;
      }
    }
    else {
      uVar16 = uVar16 & 0xffffff80;
      if ((int)uVar16 < 0x80) {
        uVar16 = 0x80;
      }
    }
    iVar21 = 0;
    do {
      if ((((iVar21 == 1) || (iVar21 == 2)) || (iVar21 == 3)) || (iVar21 == 8)) {
        iVar4 = (&frame_56.local_48)[iVar21 * 2];
        uVar14 = (uint)*(short *)(iVar4 + 4);
        uVar20 = uVar14 & 0xffffff80;
        if (uVar20 == uVar14) {
          if (bVar2 == 0) {
            uVar20 = uVar14 + 0x80;
          }
          else {
            uVar20 = uVar14 - 0x80;
          }
        }
        else if (bVar2 == 0) {
          uVar20 = uVar14 + 0x80 & 0xffffff80;
        }
        if (bVar2 == 0) {
LAB_005133f9:
          if ((int)uVar16 < (int)uVar20) {
            uVar20 = uVar16;
          }
        }
        else {
          if ((int)uVar20 < (int)uVar16) {
            uVar20 = uVar16;
          }
          if (bVar2 == 0) goto LAB_005133f9;
        }
        *(short *)(iVar4 + 4) = (short)uVar20;
        uVar19 = (ushort)(iVar4 + -0x8a03e4 >> 4);
        frame_56.local_4c = CONCAT22(PART(frame_56.local_4c,2,2),((uVar19 & 0xff80) * 2 | uVar19 & 0x7f) * 2) & 0xfffffeff
        ;
        (*(uint32_t *)&frame_56.local_56) = CONCAT22((ushort)(byte)frame_56.local_4c << 8,frame_56.local_56);
        frame_56.pStack_54.y = (ushort)PART(frame_56.local_4c,1,1) << 8;
        frame_56.pStack_54.height = 0;
        create_object(7,4,object->tribe,(T_position *)(frame_56.local_56 + 2));
      }
      iVar21 = iVar21 + 1;
    } while (iVar21 < 9);
    play_sound(object,2,0);
    queue_terrain_update((*(uint32_t *)&frame_56.local_56),2,1);
    notify_terrain_objects(1,(*(uint32_t *)&frame_56.local_56),2,0xffffffff);
  }
  remove_object(object);
  return;
}
