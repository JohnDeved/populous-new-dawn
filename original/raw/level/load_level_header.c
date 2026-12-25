#include "../original.h"

// 00485660
/* Load the level header, attribute files and scripts of the computer tribes */

void load_level_header(int param_1)

{
  int iVar1;
  int iVar2;
  T_cpatr_struct *pcVar3;
  T_level_header *plVar4;
  byte *pbVar5;
  T_cpatr_struct *pcVar6;
  struct __attribute__((packed)) { undefined1 local_224[4]; undefined1 local_220[272]; char local_110[272]; } frame_224;

  if (param_1 != 0x36) {
    plVar4 = &level_header;
    for (iVar1 = 0x9a; iVar1 != 0; iVar1 = iVar1 + -1) {
      (plVar4->profile).spells = 0;
      plVar4 = (T_level_header *)&(plVar4->profile).buildings;
    }
    get_global_file_path(frame_224.local_220,s_LEVELS_0059cd2c,0);
    _sprintf(frame_224.local_110,s__s__s_03d__s_00599838,frame_224.local_220,s_LEVL2_00599848,param_1,&DAT_00599830);
    reset_global_palettes_4a3200();
    no_file_message();
    file_name_validation(global_string_buffer,frame_224.local_110);
    iVar1 = read_file_to_mem(global_string_buffer,&level_header,0xfffffff,frame_224.local_224);
    if (iVar1 != 0) {
      memcpy_1(frame_224.local_220,s_LEVELS_0059cd2c,0);
      _sprintf(frame_224.local_110,s__s__s_03d__s_00599838,frame_224.local_220,s_LEVL2_00599848,param_1,&DAT_00599830);
      reset_global_palettes_4a3200();
      no_file_message();
      file_name_validation(global_string_buffer,frame_224.local_110);
      iVar1 = read_file_to_mem(global_string_buffer,&level_header,0xfffffff,frame_224.local_224);
      if (iVar1 != 0) {
        exit_program(0x1a);
      }
    }
    iVar2 = 0;
    pbVar5 = level_header.profile.spell_stock;
    for (iVar1 = 8; iVar1 != 0; iVar1 = iVar1 + -1) {
      pbVar5[0] = 0;
      pbVar5[1] = 0;
      pbVar5[2] = 0;
      pbVar5[3] = 0;
      pbVar5 = pbVar5 + 4;
    }
    if (0 < (int)(level_header.tribe_count - 1)) {
      pcVar3 = computer_files;
      do {
        pcVar6 = pcVar3;
        for (iVar1 = 0x24; iVar1 != 0; iVar1 = iVar1 + -1) {
          *(undefined4 *)pcVar6 = 0;
          pcVar6 = (T_cpatr_struct *)&pcVar6->field_0x4;
        }
        get_global_file_path(frame_224.local_220,s_LEVELS_0059cd2c,0);
        _sprintf(frame_224.local_110,s__s__s_03d__s_00599838,frame_224.local_220,s_CPATR_005a1e48,
                 (uint)level_header.script_ids[iVar2],&DAT_00599850);
        reset_global_palettes_4a3200();
        no_file_message();
        file_name_validation(global_string_buffer,frame_224.local_110);
        iVar1 = read_file_to_mem(global_string_buffer,pcVar3,0xfffffff,frame_224.local_224);
        if (iVar1 != 0) {
          memcpy_1(frame_224.local_220,s_LEVELS_0059cd2c,0);
          _sprintf(frame_224.local_110,s__s__s_03d__s_00599838,frame_224.local_220,s_CPATR_005a1e48,
                   (uint)level_header.script_ids[iVar2],&DAT_00599850);
          reset_global_palettes_4a3200();
          no_file_message();
          file_name_validation(global_string_buffer,frame_224.local_110);
          iVar1 = read_file_to_mem(global_string_buffer,pcVar3,0xfffffff,frame_224.local_224);
          if (iVar1 != 0) {
            exit_program(0x1a);
          }
        }
        iVar2 = iVar2 + 1;
        pcVar6 = pcVar3;
        for (iVar1 = 0xc; iVar1 != 0; iVar1 = iVar1 + -1) {
          *(undefined4 *)pcVar6 = 0;
          pcVar6 = (T_cpatr_struct *)&pcVar6->field_0x4;
        }
        pcVar3 = pcVar3 + 1;
      } while (iVar2 < (int)(level_header.tribe_count - 1));
    }
    load_level_scripts();
  }
  return;
}
