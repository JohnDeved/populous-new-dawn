#include "../original.h"

// 00417000
/* Load the view presets, from the folder of saved games if there is one, and enlarge all sprites
   to 280 / 256 */

void init_vconfig(void)

{
  struct __attribute__((packed)) { char folder[272]; char version_name[272]; char name[272]; } frame;
  bool found;
  int preset;

  get_global_file_path(frame.folder,&DAT_005999ec,0);
  _sprintf(frame.name,s__s__s__s_0059bbf0,frame.folder,s_VCONFIG0_0059bbfc,&DAT_00599850);
  _sprintf(frame.version_name,s__s__s__s_0059bbf0,frame.folder,s_VCONFIG0_0059bbfc,&DAT_00599834);
  found = read_obj_hdr(frame.version_name,2);
  if (!found) {
    memcpy_1(frame.folder,&data_dir_path,0);
    _sprintf(frame.name,s__s__s__s_0059bbf0,frame.folder,s_VCONFIG0_0059bbfc,&DAT_00599850);
    _sprintf(frame.version_name,s__s__s__s_0059bbf0,frame.folder,s_VCONFIG0_0059bbfc,&DAT_00599834);
    found = read_obj_hdr(frame.version_name,2);
  }
  if (found) {
    load_versioned_file(frame.name,frame.version_name,2,vconfig_dat_mem);
  }
  for (preset = 0; preset < 50; preset = preset + 1) {
    vconfig_dat_mem[preset].sprite_enlargement = 280;
  }
  return;
}
