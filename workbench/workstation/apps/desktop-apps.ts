// The desktop and App Studio receive the same editable PatchSDK program.
// The JSX files are input to the compiler worker, never native React imports.
import music from './Music.jsx' with { type: 'text' }
import browser from './Browser.jsx' with { type: 'text' }

export const desktopApps = {
  'Music Player': `const { app } = PatchSDK
publish(app("local.music").title("Music Player")
  .window("main", { title:"Music Player", width:830, height:355 })
  .require("files", { iface:"directory/1", source:"builtin:files",
    rights:["watch","list","read"] })
  .require("player", { iface:"player/1", source:"builtin:player",
    rights:["scope","play","setParam","stop"] })
  .react("main", { entry:"Music.jsx", files:{
    "Music.jsx":String.raw\`${music}\`
  }}).build())`,
  Browser: `const { app } = PatchSDK
publish(app("local.browser").title("Browser")
  .window("main", { title:"Browser", width:830, height:570 })
  .require("files", { iface:"directory/1", source:"builtin:files",
    rights:["watch","resolve","readText","read"] })
  .require("journal", { iface:"journal/1", source:"builtin:journal", rights:["bookmarks"] })
  .require("hypertext", { iface:"hypertext/1", source:"builtin:hypertext", rights:["open"] })
  .require("launcher", { iface:"launcher/1", source:"builtin:launcher", rights:["open"] })
  .react("main", { entry:"Browser.jsx", files:{
    "Browser.jsx":String.raw\`${browser}\`
  }}).build())`,
}
