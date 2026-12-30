#include "../original.h"

// 0049a7f0
/* Read a file if the .ver file beside it has the right version. Returns its length, or 0 */

uint load_versioned_file(char *name,char *version_name,int version,void *to)

{
  struct __attribute__((packed)) { uint length; int header_length; int header[17]; } frame;

  frame.length = 0;
  file_name_validation(global_string_buffer,version_name);
  read_file_to_mem(global_string_buffer,frame.header,0x44,&frame.header_length);
  if ((frame.header_length == 0x44) && (version == frame.header[0])) {
    file_name_validation(global_string_buffer,name);
    read_file_to_mem(global_string_buffer,to,0xfffffff,&frame.length);
  }
  return frame.length;
}
