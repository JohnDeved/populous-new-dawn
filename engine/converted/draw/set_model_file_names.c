#include "../original.h"

// 0042a480
/* Put the number of the bank into the names of the model, animation and morph files */

void set_model_file_names(char bank)

{
  char digit;

  digit = bank + '0';
  model_files[0].path[0xe] = digit;
  model_files[1].path[0xe] = digit;
  model_files[2].path[0xe] = digit;
  __builtin_memcpy(&aniob0_filename,s_objects_aniob0_0_dat_0059c8c0,0x15);
  __builtin_memcpy(&morph0_filename,s_objects_morph0_0_dat_0059c8a8,0x15);
  ((char *)&aniob0_filename)[0xf] = digit;
  ((char *)&morph0_filename)[0xf] = digit;
}
