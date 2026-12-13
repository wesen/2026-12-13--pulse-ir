// The desktop and App Studio receive the same editable PatchSDK program.
// The JSX files are input to the compiler worker, never native React imports.
import terminal from './Terminal.jsx' with { type: 'text' }
import settings from './Settings.jsx' with { type: 'text' }
import paint from './Paint.jsx' with { type: 'text' }
import viewer from './Viewer.jsx' with { type: 'text' }
import music from './Music.jsx' with { type: 'text' }
import browser from './Browser.jsx' with { type: 'text' }
import files from './Files.jsx' with { type: 'text' }
import documentSource from './Document.jsx' with { type: 'text' }

function documentApp(id: string, title: string, mode: 'md' | 'code') {
  return `const { app } = PatchSDK
publish(app("${id}").title("${title}")
  .window("main", { title:"${title}", width:940, height:570 })
  .require("files", { iface:"directory/1", source:"builtin:files",
    rights:["watch","list","read","resolve","createFile","write"] })
  .require("launcher", { iface:"launcher/1", source:"builtin:launcher", rights:["open"] })
  .require("journal", { iface:"journal/1", source:"builtin:journal", rights:["draft"] })
  .require("documents", { iface:"documents/1", source:"builtin:documents", rights:["transform"] })
  .require("clipboard", { iface:"clipboard/1", source:"builtin:clipboard", rights:["readText","writeText"] })
  .require("dialogs", { iface:"dialogs/1", source:"builtin:dialogs", rights:["confirm"] })
  .react("main", { entry:"Document.jsx", files:{
    "Document.jsx":String.raw\`const mode = "${mode}"
${documentSource}\`
  }}).build())`
}

export const desktopApps = {
  Paint: `const { app } = PatchSDK
publish(app("local.paint").title("Paint")
  .window("main", {title:"Paint",width:940,height:675})
  .require("registry", {iface:"registry/1",source:"builtin:registry",rights:["programs"]})
  .require("graphics", {iface:"graphics/1", source:"builtin:graphics",
    rights:["open","start","points","finish","undo","redo","png"]})
  .require("files", {iface:"directory/1",source:"builtin:files",rights:["read","write","createFile"]})
  .require("launcher", {iface:"launcher/1",source:"builtin:launcher",rights:["download"]})
  .react("main", {entry:"Paint.jsx",files:{
    "Paint.jsx":String.raw\`${paint}\`
  }}).build())`,
  'Image Viewer': `const { app } = PatchSDK
publish(app("local.viewer").title("Image Viewer")
  .window("main", {title:"Image Viewer",width:830,height:570})
  .require("files", {iface:"directory/1",source:"builtin:files",
    rights:["watch","list","read","resolve"]})
  .require("launcher", {iface:"launcher/1",source:"builtin:launcher",rights:["open"]})
  .react("main", {entry:"Viewer.jsx",files:{
    "Viewer.jsx":String.raw\`${viewer}\`
  }}).build())`,
  Terminal: `const { app } = PatchSDK
publish(app("local.terminal").title("Terminal")
  .window("main", {title:"Terminal",width:830,height:570})
  .require("registry",{iface:"registry/1",source:"builtin:registry",rights:["programs"]})
  .require("workflow",{iface:"workflow/1",source:"builtin:workflow",rights:["run","cancel"]})
  .require("files",{iface:"directory/1",source:"builtin:files",
    rights:["list","resolve","readText","mkdir"]})
  .require("ui",{iface:"ui/1",source:"builtin:ui",rights:["list","inspect"]})
  .require("launcher",{iface:"launcher/1",source:"builtin:launcher",rights:["open","download"]})
  .react("main",{entry:"Terminal.jsx",files:{
    "Terminal.jsx":String.raw\`${terminal}\`
  }}).build())`,
  Settings: `const { app } = PatchSDK
publish(app("local.settings").title("Settings")
  .window("main",{title:"Settings",width:650,height:455})
  .require("workspace",{iface:"workspace/1",source:"builtin:workspace",rights:["theme","export","restore"]})
  .require("files",{iface:"directory/1",source:"builtin:files",rights:["watch","list"]})
  .require("launcher",{iface:"launcher/1",source:"builtin:launcher",rights:["download"]})
  .react("main",{entry:"Settings.jsx",files:{
    "Settings.jsx":String.raw\`${settings}\`
  }}).build())`,
  Files: `const { app } = PatchSDK
publish(app("local.files").title("Files")
  .window("main", { title:"Files", width:760, height:505 })
  .require("files", { iface:"directory/1", source:"builtin:files",
    rights:["watch","list","read","resolve","mkdir","createFile","rename","move","trash","restore"] })
  .require("launcher", { iface:"launcher/1", source:"builtin:launcher", rights:["open","export"] })
  .react("main", { entry:"Files.jsx", files:{
    "Files.jsx":String.raw\`${files}\`
  }}).build())`,
  Markdown: documentApp('local.markdown', 'Markdown', 'md'),
  'Code Editor': documentApp('local.code', 'Code Editor', 'code'),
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
