#include "../original.h"

// 0049c1a0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Read balance values from levels/constant.dat over the built-in ones */

void read_levels_const(void)

{
  int iVar1;
  uint *puVar2;
  byte bVar3;
  char *pcVar4;
  uint uVar5;
  T_level_const *plVar6;
  char cVar7;
  byte *pbVar8;
  int iVar9;
  byte *pbVar10;
  int iVar11;
  T_level_const *plVar12;
  bool bVar13;
  struct __attribute__((packed)) { int local_230; byte * local_22c; int local_228; byte * local_224; undefined1 local_220[272]; char local_110[272]; } frame_230;

  pbVar8 = (byte *)big_temp_buffer;
  iVar9 = 0;
  frame_230.local_228 = 0;
  if ((PART(load_level_flags,2,1) & 0x40) == 0) {
    get_global_file_path(frame_230.local_220,s_LEVELS_0059cd2c,0);
    _sprintf(frame_230.local_110,s__s__s_00599b34,frame_230.local_220,s_constant_dat_005ca910);
    reset_global_palettes_4a3200();
    no_file_message();
    file_name_validation(global_string_buffer,frame_230.local_110);
    iVar1 = read_file_to_mem(global_string_buffer,pbVar8,0xfffffff,&frame_230.local_230);
    if (iVar1 != 0) {
      memcpy_1(frame_230.local_220,s_LEVELS_0059cd2c,0);
      _sprintf(frame_230.local_110,s__s__s_00599b34,frame_230.local_220,s_constant_dat_005ca910);
      reset_global_palettes_4a3200();
      no_file_message();
      file_name_validation(global_string_buffer,frame_230.local_110);
      read_file_to_mem(global_string_buffer,pbVar8,0xfffffff,&frame_230.local_230);
    }
    if (frame_230.local_230 != 0) {
      if ((*pbVar8 == '@') && (*(char *)((int)pbVar8 + 1) == '~')) {
        cVar7 = '\0';
        for (pbVar10 = pbVar8; pbVar10 < (byte *)(frame_230.local_230 + (int)pbVar8); pbVar10 = pbVar10 + 1) {
          bVar3 = cVar7 - 3;
          cVar7 = cVar7 + '\x01';
          *pbVar10 = ~('\x01' << (bVar3 & 7) ^ *pbVar10);
        }
        *pbVar8 = 0x20;
        *(undefined1 *)((int)pbVar8 + 1) = 0x20;
      }
      for (pcVar4 = (char *)pbVar8; pcVar4 < (char *)(frame_230.local_230 + (int)pbVar8); pcVar4 = pcVar4 + 1)
      {
        if (*pcVar4 == '\n') {
          *pcVar4 = '\0';
        }
      }
      pbVar10 = (byte *)(frame_230.local_230 + (int)pbVar8 + 0x20U & 0xfffffff0);
      uVar5 = 0xffffffff;
      frame_230.local_224 = (byte *)(frame_230.local_230 + (int)pbVar8);
      pcVar4 = s_P3CONST__005ca904;
      do {
        if (uVar5 == 0) break;
        uVar5 = uVar5 - 1;
        cVar7 = *pcVar4;
        pcVar4 = pcVar4 + 1;
      } while (cVar7 != '\0');
      frame_230.local_22c = pbVar10;
      for (; pbVar8 < frame_230.local_224; pbVar8 = pbVar8 + 1) {
        iVar1 = _iswctype((ushort)*pbVar8,8);
        while (iVar1 != 0) {
          pbVar8 = pbVar8 + 1;
          iVar1 = _iswctype((ushort)*pbVar8,8);
        }
        if ((((((*pbVar8 != 0x23) && (*pbVar8 == 0x50)) && (pbVar8[1] == 0x33)) &&
             ((pbVar8[2] == 0x43 && (pbVar8[3] == 0x4f)))) &&
            ((pbVar8[4] == 0x4e && ((pbVar8[5] == 0x53 && (pbVar8[6] == 0x54)))))) &&
           (pbVar8[7] == 0x5f)) {
          pbVar8 = pbVar8 + (~uVar5 - 1);
          iVar1 = _sscanf((char *)pbVar8,s__s____ld_005ca8f8,pbVar10,pbVar10 + 0x19);
          if (iVar1 == 2) {
            pbVar10[0x18] = 0;
            iVar9 = iVar9 + 1;
            pbVar10 = pbVar10 + 0x1d;
          }
        }
        bVar3 = *pbVar8;
        while (bVar3 != 0) {
          pbVar8 = pbVar8 + 1;
          bVar3 = *pbVar8;
        }
      }
      plVar6 = balance_values;
      cVar7 = balance_values[0].name[0];
      while (cVar7 != '\0') {
        iVar1 = 0;
        plVar6->flags = plVar6->flags & 0xfb;
        pbVar8 = frame_230.local_22c;
        plVar12 = plVar6;
        pbVar10 = frame_230.local_22c;
        if (0 < iVar9) {
LAB_0049c3e0:
          do {
            bVar3 = *pbVar8;
            bVar13 = bVar3 < (byte)plVar12->name[0];
            if (bVar3 == plVar12->name[0]) {
              if (bVar3 != 0) {
                bVar3 = pbVar8[1];
                bVar13 = bVar3 < (byte)plVar12->name[1];
                if (bVar3 != plVar12->name[1]) goto LAB_0049c400;
                pbVar8 = pbVar8 + 2;
                plVar12 = (T_level_const *)(plVar12->name + 2);
                if (bVar3 != 0) goto LAB_0049c3e0;
              }
              iVar11 = 0;
            }
            else {
LAB_0049c400:
              iVar11 = (1 - (uint)bVar13) - (uint)(bVar13 != 0);
            }
            if (iVar11 == 0) {
              bVar3 = plVar6->const_size_bytes;
              if (bVar3 == 1) {
                *(byte *)plVar6->val_ptr = pbVar10[0x19];
              }
              else if (bVar3 == 2) {
                *(short *)plVar6->val_ptr = (short)*(undefined4 *)(pbVar10 + 0x19);
              }
              else if (bVar3 == 4) {
                *plVar6->val_ptr = *(uint *)(pbVar10 + 0x19);
              }
              plVar6->flags = plVar6->flags | 4;
              frame_230.local_228 = frame_230.local_228 + 1;
              break;
            }
            iVar1 = iVar1 + 1;
            pbVar8 = pbVar10 + 0x1d;
            plVar12 = plVar6;
            pbVar10 = pbVar8;
          } while (iVar1 < iVar9);
        }
        plVar6 = plVar6 + 1;
        cVar7 = plVar6->name[0];
      }
    }
  }
  plVar6 = balance_values;
  cVar7 = balance_values[0].name[0];
  while (cVar7 != '\0') {
    if ((plVar6->flags & 4) != 0) {
      if ((plVar6->flags & 1) != 0) {
        bVar3 = plVar6->const_size_bytes;
        if (bVar3 == 1) {
          *(byte *)plVar6->val_ptr = (byte)(((uint)(byte)*plVar6->val_ptr << 8) / 100);
        }
        else if (bVar3 == 2) {
          *(ushort *)plVar6->val_ptr = (ushort)(((uint)(ushort)*plVar6->val_ptr << 8) / 100);
        }
        else if (bVar3 == 4) {
          *plVar6->val_ptr = (*plVar6->val_ptr << 8) / 100;
        }
      }
      if (((plVar6->flags & 2) != 0) && (-1 < movement_types[0].turn_rate)) {
        pbVar8 = &movement_types[0].field_0x18;
        do {
          if ((*pbVar8 & 1) != 0) {
            *(short *)(pbVar8 + -8) = (short)steep_walk_limit;
          }
          pbVar10 = pbVar8 + 2;
          pbVar8 = pbVar8 + 0x1a;
        } while (-1 < *(short *)pbVar10);
      }
    }
    plVar6 = plVar6 + 1;
    cVar7 = plVar6->name[0];
  }
  puVar2 = &unit_type_array_building[1].flags;
  do {
    if ((*puVar2 & 1) != 0) {
      *(byte *)(puVar2 + -10) = (byte)person_types[*(byte *)((int)puVar2 + -0x17)].population_value;
    }
    puVar2 = puVar2 + 0x13;
  } while (puVar2 < (byte *)((int)&unit_type_array_building[0x13].flags + 1));
  _DAT_005aa448 = mana_f_housed;
  if (mana_f_housed <= mana_f_training) {
    _DAT_005aa448 = mana_f_training;
  }
  if (_DAT_005aa448 <= mana_f_working) {
    _DAT_005aa448 = mana_f_working;
  }
  return;
}
