#include "../original.h"

// 0040c690
/* Load models, sequences and morphs of a bank */

char load_model_bank_files(byte param_1)

{
  byte bVar1;
  char cVar2;
  int iVar3;
  T_objs0_struct *poVar4;
  byte bVar5;
  byte *pbVar6;
  uint uVar7;
  struct __attribute__((packed)) { int local_48; undefined4 local_44; char local_40[64]; } frame_48;

  uVar7 = (uint)(char)param_1;
  if (current_obj_num != uVar7) {
    if (model_bank_state != '\0') {
      free_sprite_array(model_files);
      set_global_resource(6,3,(T_sprite_container *)0x0,0);
      model_bank_state = '\0';
    }
    _sprintf(frame_48.local_40,s_objects_objs0__d_ver_00599898,uVar7);
    cVar2 = read_obj_hdr(frame_48.local_40,5);
    if (cVar2 != '\0') {
      _sprintf(frame_48.local_40,s_objects_objs0__d_dat_00599880,uVar7);
      reset_global_palettes_4a3200();
      no_file_message();
      file_name_validation(global_string_buffer,frame_48.local_40);
      iVar3 = open_file(&frame_48.local_44,global_string_buffer,0x80000001);
      if (iVar3 == 0) {
        close_handle(frame_48.local_44);
        set_model_file_names(param_1);
        uVar7 = load_resource_list(model_files);
        if ((char)uVar7 != '\0') {
          set_global_resource(1,3,model_files,0);
          current_obj_num = param_1;
          model_bank_state = '\x01';
          relocate_model_pointers();
          reset_global_palettes_4a3200();
          no_file_message();
          file_name_validation(global_string_buffer,&aniob0_filename);
          read_file_to_mem(global_string_buffer,aniob0_mem,0xfffffff,&frame_48.local_48);
          bVar5 = 0;
          pbVar6 = aniob0_mem + 8;
          do {
            if (*pbVar6 != 0) {
              bVar1 = pbVar6[-8];
              poVar4 = objs0_mem + bVar1;
              if (poVar4 < obj_mem_end) {
                *(byte *)&poVar4->flags = (byte)poVar4->flags | 0x40;
                objs0_mem[bVar1].morph_index = bVar5;
              }
            }
            pbVar6 = pbVar6 + 10;
            bVar5 = bVar5 + 1;
          } while (pbVar6 < aniob0_mem + 0xf8);
          frame_48.local_48 = 0;
          reset_global_palettes_4a3200();
          no_file_message();
          file_name_validation(global_string_buffer,&morph0_filename);
          read_file_to_mem(global_string_buffer,morph0_mem,0x23f0,&frame_48.local_48);
          if (frame_48.local_48 != 0) {
            prepare_morphs();
          }
          if (param_1 != 1) {
            mark_tribe_colored_models();
          }
        }
      }
    }
  }
  return model_bank_state;
}
