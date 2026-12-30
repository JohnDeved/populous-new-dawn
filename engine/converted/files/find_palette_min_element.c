#include "../original.h"

// 00526660
byte find_palette_min_element(uint *palette,byte r,byte g,byte b)

{
  uint uVar1;
  uint uVar2;
  byte *pbVar3;
  uint uVar4;
  uint uVar5;
  int iVar6;
  uint *puVar7;
  int iVar8;
  uint uVar9;
  uint uVar10;
  uint uVar11;
  int iVar12;
  uint uVar13;
  int iVar14;
  uint uVar15;
  uint uVar16;
  ushort local_214;
  ushort uStack_212;
  struct __attribute__((packed)) { byte local_200[256]; byte local_100[256]; } frame_200;

  uVar16 = (uint)r;
  uVar13 = (uint)g;
  uVar1 = (uint)b;
  iVar12 = 0x1000000;
  uVar2 = 0;
  uStack_212 = 0;
  local_214 = 0;
  puVar7 = palette;
  do {
    iVar14 = uVar1 - *(byte *)((int)puVar7 + 2);
    iVar6 = uVar13 - *(byte *)((int)puVar7 + 1);
    iVar8 = uVar16 - (byte)*puVar7;
    iVar6 = iVar14 * iVar14 + iVar6 * iVar6 + iVar8 * iVar8;
    if ((iVar6 < iVar12) && (iVar12 = iVar6, iVar6 == 0)) goto LAB_005268d7;
    uVar2 = uVar2 + 1;
    puVar7 = puVar7 + 1;
  } while (uVar2 < 0x100);
  pbVar3 = frame_200.local_100;
  uVar2 = 0;
  puVar7 = palette;
  do {
    iVar8 = uVar1 - *(byte *)((int)puVar7 + 2);
    iVar14 = uVar13 - *(byte *)((int)puVar7 + 1);
    iVar6 = uVar16 - (byte)*puVar7;
    if (iVar8 * iVar8 + iVar14 * iVar14 + iVar6 * iVar6 == iVar12) {
      uStack_212 = uStack_212 + 1;
      *pbVar3 = (byte)uVar2;
      pbVar3 = pbVar3 + 1;
    }
    uVar2 = uVar2 + 1;
    puVar7 = puVar7 + 1;
  } while (uVar2 < 0x100);
  if (uStack_212 == 1) {
    return frame_200.local_100[0];
  }
  uVar2 = 0;
  iVar12 = 0x1000000;
  if (uStack_212 != 0) {
    do {
      puVar7 = palette + frame_200.local_100[uVar2];
      uVar15 = uVar1 - *(byte *)((int)puVar7 + 2);
      uVar9 = (int)uVar15 >> 0x1f;
      uVar4 = uVar13 - *(byte *)((int)puVar7 + 1);
      uVar10 = (int)uVar4 >> 0x1f;
      uVar5 = uVar16 - (byte)*puVar7;
      uVar11 = (int)uVar5 >> 0x1f;
      iVar6 = ((uVar5 ^ uVar11) - uVar11) + (((uVar15 ^ uVar9) - uVar9) - uVar10) + (uVar4 ^ uVar10)
      ;
      if (iVar6 < iVar12) {
        iVar12 = iVar6;
      }
      uVar2 = uVar2 + 1;
    } while (uVar2 < uStack_212);
  }
  pbVar3 = frame_200.local_200;
  uVar2 = 0;
  if (uStack_212 != 0) {
    do {
      puVar7 = palette + frame_200.local_100[uVar2];
      uVar15 = uVar1 - *(byte *)((int)puVar7 + 2);
      uVar9 = (int)uVar15 >> 0x1f;
      uVar4 = uVar13 - *(byte *)((int)puVar7 + 1);
      uVar10 = (int)uVar4 >> 0x1f;
      uVar5 = uVar16 - (byte)*puVar7;
      uVar11 = (int)uVar5 >> 0x1f;
      if ((((((uVar15 ^ uVar9) - uVar9) - uVar10) + (uVar4 ^ uVar10)) - uVar11) + (uVar5 ^ uVar11)
          == iVar12) {
        local_214 = local_214 + 1;
        *pbVar3 = frame_200.local_100[uVar2];
        pbVar3 = pbVar3 + 1;
      }
      uVar2 = uVar2 + 1;
    } while (uVar2 < uStack_212);
  }
  if (local_214 == 1) {
    return frame_200.local_200[0];
  }
  uVar13 = 0;
  uVar16 = 0x1000000;
  if (local_214 != 0) {
    do {
      uVar4 = (uint)*(byte *)((int)palette + (uint)frame_200.local_200[uVar13] * 4 + 2);
      uVar2 = (uint)*(byte *)((int)(palette + frame_200.local_200[uVar13]) + 1);
      uVar1 = (uint)(byte)palette[frame_200.local_200[uVar13]];
      uVar1 = uVar4 * uVar4 + (uVar1 * uVar1 + uVar2 * uVar2) * 2;
      if (uVar1 < uVar16) {
        frame_200.local_200[0] = frame_200.local_200[uVar13];
        uVar16 = uVar1;
      }
      uVar13 = uVar13 + 1;
    } while (uVar13 < local_214);
    return frame_200.local_200[0];
  }
  uVar2 = (uint)frame_200.local_200[0];
LAB_005268d7:
  return (byte)uVar2;
}
