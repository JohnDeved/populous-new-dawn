#include "../original.h"

// 005032a0
/* List up to 16 building sites near an order-7 helper and how many carriers each needs (keeps only
   the low byte of the need) */

void plan_timber_deliveries(T_person *person)

{
  short sVar1;
  int iVar2;
  int iVar3;
  int iVar4;
  undefined2 uVar5;
  int iVar6;
  bool bVar7;
  T_building *building;
  int iVar8;
  int iVar9;
  int *piVar10;
  ushort *puVar11;
  ushort *puVar12;
  int *piVar13;
  struct __attribute__((packed)) { byte local_425; int local_424; int local_420; uint local_41c; ushort * local_418; char tail[12]; } frame_425;
  struct __attribute__((packed)) { int local_408; int local_404; int local_400; undefined4 local_3fc; undefined4 local_3f8; int local_3f4[253]; } frame_408;

  iVar9 = 0;
  piVar10 = &frame_408.local_400;
  frame_425.local_420 = 0;
  frame_425.local_424 = person->tribe * 0xc65 + 0x89d1c8;
  do {
    if (frame_425.local_420 == 0) {
      building = *(T_building **)(frame_425.local_424 + 0x889);
    }
    else {
      building = *(T_building **)(frame_425.local_424 + 0x885);
    }
    if (building != (T_building *)0x0) {
      frame_425.local_418 = &person->x;
      piVar13 = piVar10;
      do {
        iVar6 = calc_distance_toroidal((short *)frame_425.local_418,(short *)&building->x);
        piVar10 = piVar13;
        if ((iVar6 < 0x2801) &&
           (uVar5 = missing_wood(building,&frame_425.local_41c,&frame_408.local_408,&frame_408.local_404,&frame_425.local_425),
           frame_425.local_41c != 0)) {
          *piVar13 = (int)building;
          piVar10 = piVar13 + 4;
          iVar9 = iVar9 + 1;
          *(short *)(piVar13 + 1) = (short)frame_425.local_41c;
          *(undefined2 *)((int)piVar13 + 6) = uVar5;
          *(short *)(piVar13 + 2) = (short)frame_408.local_408;
          *(short *)((int)piVar13 + 10) = (short)frame_408.local_404;
          piVar13[3] = (uint)frame_425.local_425 * iVar6;
          if (0x3f < iVar9) break;
        }
        building = (T_building *)building->next_in_list;
        piVar13 = piVar10;
      } while (building != (T_building *)0x0);
    }
    frame_425.local_420 = frame_425.local_420 + 1;
  } while (frame_425.local_420 < 2);
  do {
    bVar7 = true;
    if (1 < iVar9) {
      piVar10 = &frame_408.local_400;
      iVar6 = iVar9 + -1;
      do {
        if (piVar10[7] < piVar10[3]) {
          bVar7 = false;
          iVar8 = *piVar10;
          iVar2 = piVar10[1];
          iVar3 = piVar10[2];
          iVar4 = piVar10[3];
          *piVar10 = piVar10[4];
          piVar10[1] = piVar10[5];
          piVar10[2] = piVar10[6];
          piVar10[3] = piVar10[7];
          piVar10[4] = iVar8;
          piVar10[5] = iVar2;
          piVar10[6] = iVar3;
          piVar10[7] = iVar4;
        }
        piVar10 = piVar10 + 4;
        iVar6 = iVar6 + -1;
      } while (iVar6 != 0);
    }
  } while (!bVar7);
  iVar6 = 0;
  iVar8 = 0;
  puVar12 = &person->anchor_x;
  do {
    if (0xf < iVar8) break;
    piVar10 = &frame_408.local_400;
    frame_425.local_424 = 0;
    puVar11 = puVar12;
    if (0 < iVar9) {
      do {
        puVar12 = puVar11;
        if (0xf < iVar8) break;
        if (iVar6 == 0) {
          sVar1 = *(short *)((int)piVar10 + 6);
        }
        else {
          sVar1 = (short)piVar10[1];
        }
        if (sVar1 != 0) {
          if (iVar6 == 0) {
            *(undefined1 *)((int)puVar11 + 3) = 0;
            *(undefined1 *)(puVar11 + 1) = *(undefined1 *)((int)piVar10 + 6);
          }
          else {
            *(char *)((int)puVar11 + 3) = (char)(short)piVar10[2] + *(char *)((int)piVar10 + 10);
            *(undefined1 *)(puVar11 + 1) = 0;
          }
          puVar12 = puVar11 + 2;
          iVar8 = iVar8 + 1;
          *(char *)(puVar11 + 1) = (char)(((char)puVar11[1] + 99) / 100);
          *(char *)((int)puVar11 + 3) = (char)((*(char *)((int)puVar11 + 3) + 99) / 100);
          *puVar11 = *(ushort *)(*piVar10 + 0x24);
        }
        piVar10 = piVar10 + 4;
        frame_425.local_424 = frame_425.local_424 + 1;
        puVar11 = puVar12;
      } while (frame_425.local_424 < iVar9);
    }
    iVar6 = iVar6 + 1;
  } while (iVar6 < 2);
  if (0x10 < iVar9) {
    iVar9 = 0x10;
  }
  person->motion_timer = (short)iVar9;
  return;
}
