#include "../original.h"

// 00492e60
/* Read a language file and note where each text begins */

uint load_lang(char *name)

{
  struct __attribute__((packed)) { uint handle; int done; char path[272]; char folder[272]; } frame;
  int size;
  ushort *character;
  int number;

  get_global_file_path(frame.folder,s_LANGUAGE_005ca2b4,0);
  _sprintf(frame.path,s__s__s_00599b34,frame.folder,name);
  file_name_validation(global_string_buffer,frame.path);
  if (open_file(&frame.handle,global_string_buffer,0x80000001) != 0) {
    _sprintf(frame.path,s_language__s_005ca2a8,name);
    file_name_validation(global_string_buffer,frame.path);
    if (open_file(&frame.handle,global_string_buffer,0x80000001) != 0) {
      return 0;
    }
  }
  size = get_file_size(frame.handle);
  character = (ushort *)malloc_1(size);
  if (character == (ushort *)0x0) {
    close_handle(frame.handle);
    return 0;
  }
  read_file(frame.handle,character,size,&frame.done);
  if (size != frame.done) {
    return 0;
  }
  text_memory_end = character + size;
  text_memory = character;
  for (number = 0; number < 1318; number = number + 1) {
    (&texts)[number] = character;
    while (*character != 0) {
      character = character + 1;
    }
    character = character + 1;
  }
  close_handle(frame.handle);
  return 1;
}
