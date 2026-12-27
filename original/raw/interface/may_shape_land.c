#include "../original.h"

// 0047bf00
char may_shape_land(sbyte param_1,ushort param_2,int param_3)

{
  char cVar1;
  char cVar2;
  T_object *poVar3;
  ushort uVar4;
  ushort uVar5;
  ushort uVar6;
  ushort uVar7;
  ushort uVar8;
  ushort uVar9;
  ushort uVar10;
  char cVar11;
  byte bVar12;
  char cVar13;
  uint uVar14;
  uint uVar15;
  uint uVar16;
  uint *puVar17;
  uint uVar18;
  char cVar19;
  uint uVar20;
  undefined2 local_54;
  undefined2 local_52;
  struct __attribute__((packed)) { uint local_50; ushort local_4c; char gap_48[2]; int local_48; ushort local_44; char gap_40[2]; int local_40; ushort local_3c; char gap_38[2]; int local_38; ushort local_34; char gap_30[2]; int local_30; ushort local_2c; char gap_28[2]; int local_28; ushort local_24; char gap_20[2]; int local_20; ushort local_1c; char gap_18[2]; int local_18; ushort local_14; char gap_10[2]; int local_10; ushort local_c; char gap_8[2]; uint local_8; uint local_4; } frame_50;

  cVar19 = '\0';
  uVar14 = (param_2 & 0xfe) * 2 | param_2 & 0xfe00;
  PART(local_52,1,1) = (char)(param_2 >> 8);
  cVar2 = PART(local_52,1,1);
  PART(local_52,1,1) = PART(local_52,1,1) + '\x02';
  PART(local_52,0,1) = (char)param_2;
  cVar1 = (char)local_52;
  if ((*(byte *)((int)&game_state.cells[0].flags + uVar14 * 4 + 3) & 4) == 0) {
    uVar15 = (uint)local_52;
    uVar18 = (uint)local_52;
    PART(local_52,0,1) = (char)local_52 + '\x02';
    uVar20 = (uint)local_52;
    uVar16 = (uint)local_52;
    local_52 = CONCAT11(cVar2,(char)local_52);
    if (((((&game_state.cells[0].height)[uVar14 * 2] != 0) &&
         ((&game_state.cells[0].height)[((uVar15 & 0xfe) * 2 | uVar18 & 0xfe00) * 2] != 0)) &&
        ((&game_state.cells[0].height)[((uVar16 & 0xfe) * 2 | uVar20 & 0xfe00) * 2] != 0)) &&
       ((&game_state.cells[0].height)[((local_52 & 0xfe) * 2 | local_52 & 0xfe00) * 2] != 0)) {
      if (param_3 == 0) {
        cVar19 = '\x01';
      }
      else {
        bVar12 = start_cell_search('\x02',0,0,10);
        frame_50.local_50 = (uint)bVar12;
        if (frame_50.local_50 != 0) {
          do {
            while( true ) {
              do {
                cVar13 = next_search_cell((byte)frame_50.local_50,&frame_50.local_8,&frame_50.local_4);
                if (cVar13 == '\0') goto LAB_0047c0b6;
                local_52 = CONCAT11((char)frame_50.local_4 * '\x02' + cVar2,(char)frame_50.local_8 * '\x02' + cVar1);
                uVar14 = (local_52 & 0xfe) * 2 | local_52 & 0xfe00;
              } while ((byte)((&game_state.cells[0].site_and_towers)[uVar14 * 4] & 0xf) !=
                       (byte)(param_1 + 1U));
              uVar15 = (&game_state.cells[0].flags)[uVar14];
              if ((uVar15 & 0x200) != 0) break;
              if ((uVar15 & 0x10000) != 0) goto LAB_0047c0b4;
            }
          } while (object_by_id[(&game_state.cells[0].building)[uVar14 * 2] & 0x3ff]->state != 2);
LAB_0047c0b4:
          cVar19 = '\x01';
LAB_0047c0b6:
          end_cell_search((byte)frame_50.local_50);
        }
      }
      if (cVar19 != '\0') {
        local_54 = param_2 & 0xfefe;
        frame_50.local_c = local_54;
        cVar13 = (char)local_54;
        cVar11 = PART(local_54,1,1);
        PART(local_54,1,1) = PART(local_54,1,1) + '\x02';
        local_54 = CONCAT11(PART(local_54,1,1),(char)local_54 + -2);
        uVar4 = local_54;
        frame_50.local_4c = local_54;
        local_54 = CONCAT11(PART(local_54,1,1),cVar13);
        uVar5 = local_54;
        frame_50.local_44 = local_54;
        cVar1 = cVar13 + '\x02';
        local_54 = CONCAT11(PART(local_54,1,1),cVar1);
        uVar6 = local_54;
        frame_50.local_3c = local_54;
        local_54 = CONCAT11(cVar11,cVar1);
        uVar7 = local_54;
        frame_50.local_34 = local_54;
        cVar2 = cVar11 + -2;
        local_54 = CONCAT11(cVar2,cVar1);
        uVar8 = local_54;
        frame_50.local_2c = local_54;
        local_54 = CONCAT11(cVar2,cVar13);
        uVar9 = local_54;
        frame_50.local_24 = local_54;
        local_54 = CONCAT11(cVar2,cVar13 + -2);
        uVar10 = local_54;
        frame_50.local_1c = local_54;
        local_54 = CONCAT11(cVar11,cVar13 + -2);
        frame_50.local_14 = local_54;
        frame_50.local_50 = ((uVar4 & 0xfe) * 2 | uVar4 & 0xfe00) * 4 + 0x8a03e4;
        frame_50.local_48 = ((uVar5 & 0xfe) * 2 | uVar5 & 0xfe00) * 4 + 0x8a03e4;
        frame_50.local_40 = ((uVar6 & 0xfe) * 2 | uVar6 & 0xfe00) * 4 + 0x8a03e4;
        frame_50.local_38 = ((uVar7 & 0xfe) * 2 | uVar7 & 0xfe00) * 4 + 0x8a03e4;
        frame_50.local_30 = ((uVar8 & 0xfe) * 2 | uVar8 & 0xfe00) * 4 + 0x8a03e4;
        frame_50.local_28 = ((uVar9 & 0xfe) * 2 | uVar9 & 0xfe00) * 4 + 0x8a03e4;
        frame_50.local_20 = ((uVar10 & 0xfe) * 2 | uVar10 & 0xfe00) * 4 + 0x8a03e4;
        frame_50.local_18 = ((local_54 & 0xfe) * 2 | local_54 & 0xfe00) * 4 + 0x8a03e4;
        puVar17 = &frame_50.local_50;
        frame_50.local_10 = ((frame_50.local_c & 0xfe) * 2 | frame_50.local_c & 0xfe00) * 4 + 0x8a03e4;
        do {
          if (cVar19 == '\0') {
            return '\0';
          }
          poVar3 = object_by_id[*(short *)(*puVar17 + 6)];
          while ((poVar3 != (T_object *)0x0 && (cVar19 != '\0'))) {
            if ((poVar3->class == 1) && ((poVar3->tribe != -1 && (param_1 != poVar3->tribe)))) {
              cVar19 = '\0';
            }
            poVar3 = object_by_id[poVar3->cell_next];
          }
          puVar17 = puVar17 + 2;
        } while (puVar17 < &frame_50.local_8);
      }
    }
  }
  return cVar19;
}
